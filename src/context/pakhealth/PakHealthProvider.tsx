import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { DEMO_ACCOUNTS, DEMO_OTP } from 'src/data/pakhealth/accounts';
import { createRegisteredPatient } from 'src/data/pakhealth/patients';
import { createSeedState } from 'src/data/pakhealth/seed';
import { buildDoctorBrief } from 'src/services/pakhealth/mockDoctorBriefService';
import {
  accountByRole,
  loginWithPassword,
  requestDemoOtp,
  sessionFromAccount,
} from 'src/services/pakhealth/mockAuthService';
import { draftFromExtraction, extractDocument } from 'src/services/pakhealth/mockScannerService';
import { delay } from 'src/services/pakhealth/delay';
import type { MedicalRecord, PakState, RecordInput, SafetyAlert, ScanDraft, Session } from 'src/types/pakhealth';
import { nowISO, uid } from 'src/utils/pakhealth/format';
import { alertHiddenFromDoctor, redactGeneralMention } from 'src/utils/pakhealth/privacy';
import { TAB_SESSION_KEY, readState, writeState } from 'src/utils/pakhealth/storage';
import {
  AccessContext,
  AuthContext,
  MedicalContext,
  NotificationContext,
  PatientContext,
  type RegisterInput,
} from './contexts';
import {
  commitDraftVerification,
  commitNewRecord,
  commitRecordEdits,
  commitRecordVerification,
  commitScenario,
  makeActivity,
  makeNotification,
} from './mutations';

function readTabSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(TAB_SESSION_KEY);
    return raw ? JSON.parse(raw) as Session : null;
  } catch {
    return null;
  }
}

function loadInitial(): PakState {
  const seed = createSeedState();
  try {
    const saved = readState();
    if (!saved || saved.version !== 1) {
      const tab = readTabSession();
      return tab ? { ...seed, session: tab } : seed;
    }
    const merged: PakState = {
      ...seed,
      ...saved,
      settings: { ...seed.settings, ...saved.settings },
      access: { ...seed.access, ...saved.access },
      patients: saved.patients?.length ? saved.patients : seed.patients,
      records: saved.records?.length ? saved.records : seed.records,
      alerts: saved.alerts?.length ? saved.alerts : seed.alerts,
      drafts: saved.drafts?.length ? saved.drafts : seed.drafts,
      notifications: saved.notifications?.length ? saved.notifications : seed.notifications,
      activities: saved.activities?.length ? saved.activities : seed.activities,
      users: saved.users ?? [],
      passwordOverrides: saved.passwordOverrides ?? {},
      briefs: saved.briefs ?? {},
      pendingAuth: saved.pendingAuth ?? null,
      session: saved.session ?? null,
      selectedPatientId: saved.selectedPatientId || seed.selectedPatientId,
      lastLookupCnic: saved.lastLookupCnic ?? null,
    };
    if (!merged.session) {
      const tab = readTabSession();
      if (tab) merged.session = tab;
    }
    return merged;
  } catch {
    return seed;
  }
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

function titleForSession(alert: SafetyAlert, state: PakState) {
  if (state.session?.role !== 'doctor') return alert.title;
  const patient = state.patients.find((item) => item.id === alert.patientId);
  if (!patient) return alert.title;
  if (alertHiddenFromDoctor(patient, alert, state.access[patient.id] !== false)) {
    return 'A demonstration alert was saved without Specific History details';
  }
  return alert.title;
}

function announceAlerts(alerts: SafetyAlert[], state: PakState) {
  const titled = alerts.map((item) => ({ ...item, title: titleForSession(item, state) }));
  const critical = titled.find((item) => item.severity === 'critical');
  const high = titled.find((item) => item.severity === 'high');
  const moderate = titled.find((item) => item.severity === 'moderate');
  if (critical) {
    toast.error(critical.title, { description: 'Demonstration alert. Not clinical advice.' });
    return;
  }
  if (high) {
    toast.warning(high.title, { description: 'Demonstration alert. Not clinical advice.' });
    return;
  }
  if (moderate) {
    toast.warning(moderate.title, { description: 'Demonstration warning. Not clinical advice.' });
    return;
  }
  if (titled[0]) {
    toast.message(titled[0].title, { description: 'Demonstration safety check finished.' });
  }
}

export function PakHealthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PakState>(loadInitial);
  const [busy, setBusy] = useState(false);
  const stateRef = useRef(state);
  const verifiedLocks = useRef(new Set<string>());
  stateRef.current = state;

  useEffect(() => {
    writeState(state);
  }, [state]);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    setBusy(true);
    const result = await loginWithPassword(email, password, stateRef.current);
    setBusy(false);
    if (!result.ok) return result;
    setState((current) => ({
      ...current,
      session: result.session,
      selectedPatientId: result.session.patientId ?? current.selectedPatientId,
      settings: { ...current.settings, rememberSession: remember },
      activities: [
        makeActivity(result.session.patientId ?? current.selectedPatientId, 'Signed in', `${result.session.name} opened the ${result.session.role} demo.`),
        ...current.activities,
      ].slice(0, 50),
    }));
    toast.success(`Welcome, ${result.session.name}`);
    return result;
  }, []);

  const logout = useCallback(() => {
    setState((current) => ({ ...current, session: null }));
    toast.success('Signed out of the demo');
  }, []);

  const switchRole = useCallback((role: Parameters<typeof accountByRole>[0]) => {
    const account = accountByRole(role);
    setState((current) => ({
      ...current,
      session: sessionFromAccount(account),
      selectedPatientId: account.patientId ?? current.selectedPatientId,
    }));
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    if (!name || !email || !input.password) {
      return { ok: false as const, message: 'Name, email and password are required.' };
    }
    if (input.password.length < 8) {
      return { ok: false as const, message: 'Use at least 8 characters for the demo password.' };
    }
    const taken = DEMO_ACCOUNTS.some((item) => item.email === email)
      || stateRef.current.users.some((item) => item.email.toLowerCase() === email);
    if (taken) {
      return { ok: false as const, message: 'That email is already in the demo directory.' };
    }
    setState((current) => ({
      ...current,
      pendingAuth: {
        email,
        purpose: 'register',
        code: DEMO_OTP,
        otpVerified: false,
        registration: { ...input, name, email },
      },
    }));
    return { ok: true as const, data: null };
  }, []);

  const requestPasswordOtp = useCallback(async (email: string) => {
    setBusy(true);
    const result = await requestDemoOtp(email, stateRef.current.users);
    setBusy(false);
    if (!result.ok) return { ok: false as const, message: result.message };
    setState((current) => ({
      ...current,
      pendingAuth: {
        email: result.email,
        purpose: 'reset',
        code: result.code,
        otpVerified: false,
      },
    }));
    return { ok: true as const, data: null };
  }, []);

  const verifyOtp = useCallback(async (code: string) => {
    const pending = stateRef.current.pendingAuth;
    if (!pending) return { ok: false as const, message: 'Request a code before verifying.' };
    if (code.trim() !== pending.code) {
      return { ok: false as const, message: 'That code does not match. The demonstration code is 123456.' };
    }
    if (pending.purpose === 'reset') {
      setState((current) => ({
        ...current,
        pendingAuth: current.pendingAuth ? { ...current.pendingAuth, otpVerified: true } : null,
      }));
      return { ok: true as const, data: { purpose: 'reset' as const } };
    }
    const registration = pending.registration;
    if (!registration) return { ok: false as const, message: 'Registration details were missing. Start again.' };
    const patient = registration.role === 'patient'
      ? createRegisteredPatient(registration)
      : null;
    const account = {
      id: uid('user'),
      name: registration.name,
      email: registration.email,
      password: registration.password,
      role: registration.role,
      patientId: patient?.id,
      phone: registration.phone,
      city: registration.city,
    };
    setState((current) => ({
      ...current,
      users: [...current.users, account],
      patients: patient ? [...current.patients, patient] : current.patients,
      access: patient ? { ...current.access, [patient.id]: true } : current.access,
      session: sessionFromAccount(account),
      selectedPatientId: patient?.id ?? current.selectedPatientId,
      pendingAuth: null,
    }));
    toast.success('Demo account created');
    return { ok: true as const, data: { purpose: 'register' as const } };
  }, []);

  const resetPassword = useCallback(async (password: string) => {
    const pending = stateRef.current.pendingAuth;
    if (!pending || pending.purpose !== 'reset' || !pending.otpVerified) {
      return { ok: false as const, message: 'Verify the demonstration code before choosing a new password.' };
    }
    if (password.length < 8) {
      return { ok: false as const, message: 'Use at least 8 characters.' };
    }
    const email = pending.email.toLowerCase();
    setState((current) => ({
      ...current,
      passwordOverrides: { ...current.passwordOverrides, [email]: password },
      users: current.users.map((item) => (
        item.email.toLowerCase() === email ? { ...item, password } : item
      )),
      pendingAuth: null,
    }));
    toast.success('Demo password updated');
    return { ok: true as const, data: null };
  }, []);

  const updateProfile = useCallback((patch: { name: string; phone: string; city: string }) => {
    setState((current) => {
      if (!current.session) return current;
      const session = { ...current.session, ...patch };
      return {
        ...current,
        session,
        users: current.users.map((item) => (
          item.id === session.userId ? { ...item, ...patch } : item
        )),
        patients: current.patients.map((item) => (
          item.id === session.patientId ? { ...item, name: patch.name, phone: patch.phone, city: patch.city } : item
        )),
      };
    });
    toast.success('Profile updated for this demo session');
  }, []);

  const updateSettings = useCallback((patch: Partial<PakState['settings']>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }, []);

  const resetDemo = useCallback(() => {
    verifiedLocks.current.clear();
    setState(createSeedState());
    toast.success('Demonstration data restored');
  }, []);

  const selectPatient = useCallback((id: string) => {
    setState((current) => ({ ...current, selectedPatientId: id }));
  }, []);

  const updateEmergencyContact = useCallback((patientId: string, contact: PakState['patients'][number]['emergencyContact']) => {
    setState((current) => ({
      ...current,
      patients: current.patients.map((item) => (
        item.id === patientId ? { ...item, emergencyContact: contact } : item
      )),
    }));
    toast.success('Emergency contact updated');
  }, []);

  const updatePatientBasics = useCallback((patientId: string, patch: { bloodGroup: string; phone: string; city: string }) => {
    setState((current) => ({
      ...current,
      patients: current.patients.map((item) => (item.id === patientId ? { ...item, ...patch } : item)),
        session: current.session?.patientId === patientId
        ? { ...current.session, phone: patch.phone, city: patch.city }
        : current.session,
    }));
  }, []);

  const recordsFor = useCallback((patientId: string) => {
    const current = stateRef.current;
    const session = current.session;
    const rows = current.records.filter((item) => item.patientId === patientId);
    if (!session) return [];
    if (session.role === 'patient') {
      return session.patientId === patientId ? rows : [];
    }
    if (session.role === 'doctor') {
      if (current.access[patientId] !== false) return rows;
      const patient = current.patients.find((item) => item.id === patientId);
      const general = rows.filter((item) => item.layer === 'general');
      return patient ? general.map((item) => redactGeneralMention(patient, item)) : general;
    }
    return [];
  }, []);

  const addRecord = useCallback(async (input: RecordInput) => {
    const session = stateRef.current.session;
    if (!session || session.role === 'paramedic') {
      return { ok: false as const, message: 'This demo role cannot add chart records.' };
    }
    setBusy(true);
    await delay(350);
    const safeInput = session.role === 'doctor' ? input : { ...input, verificationStatus: 'pending' as const };
    let alerts: SafetyAlert[] = [];
    setState((current) => {
      const result = commitNewRecord(current, safeInput, session.name);
      alerts = result.alerts;
      return result.state;
    });
    setBusy(false);
    toast.success(safeInput.verificationStatus === 'verified' ? 'Record added to the timeline' : 'Record saved as pending verification');
    announceAlerts(alerts, stateRef.current);
    return { ok: true as const, data: { alerts } };
  }, []);

  const updateRecord = useCallback((id: string, patch: Partial<MedicalRecord>) => {
    const session = stateRef.current.session;
    let alerts: SafetyAlert[] = [];
    setState((current) => {
      const existing = current.records.find((item) => item.id === id);
      if (!existing) return current;
      const edited = commitRecordEdits(current, id, {
        ...patch,
        verificationStatus: existing.verificationStatus,
      });
      if (patch.verificationStatus === 'verified' && existing.verificationStatus !== 'verified' && session?.role === 'doctor') {
        const verified = commitRecordVerification(edited, id, session.name);
        alerts = verified.alerts;
        return verified.state;
      }
      return edited;
    });
    if (alerts.length) announceAlerts(alerts, stateRef.current);
    toast.success('Record updated');
  }, []);

  const verifyRecord = useCallback(async (id: string) => {
    const session = stateRef.current.session;
    if (session?.role !== 'doctor') {
      return { ok: false as const, message: 'Only the doctor demo can verify and sign.' };
    }
    const lock = `record:${id}`;
    const existing = stateRef.current.records.find((item) => item.id === id);
    if (!existing) return { ok: false as const, message: 'That record is no longer on the chart.' };
    if (existing.verificationStatus === 'verified' || verifiedLocks.current.has(lock)) {
      return { ok: false as const, message: 'This record is already verified.' };
    }
    verifiedLocks.current.add(lock);
    setBusy(true);
    await delay(400);
    let alerts: SafetyAlert[] = [];
    let missing = false;
    let already = false;
    setState((current) => {
      const result = commitRecordVerification(current, id, session.name);
      alerts = result.alerts;
      missing = result.missing;
      already = result.already;
      if (result.missing || result.already) verifiedLocks.current.delete(lock);
      return result.state;
    });
    setBusy(false);
    if (missing) return { ok: false as const, message: 'That record is no longer on the chart.' };
    if (already) return { ok: false as const, message: 'This record is already verified.' };
    toast.success('Record verified and signed');
    announceAlerts(alerts, stateRef.current);
    return { ok: true as const, data: { alerts } };
  }, []);

  const uploadDraft = useCallback(async (input: { patientId: string; docType: ScanDraft['docType']; file: File }) => {
    const extension = input.file.name.split('.').pop()?.toLowerCase() ?? '';
    const mime = input.file.type === 'image/jpg'
      ? 'image/jpeg'
      : input.file.type || (
        extension === 'jpg' || extension === 'jpeg'
          ? 'image/jpeg'
          : extension === 'png'
            ? 'image/png'
            : extension === 'pdf'
              ? 'application/pdf'
              : ''
      );
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(mime)) {
      return { ok: false as const, message: 'Use a JPG, JPEG, PNG, or PDF file under 2 MB.' };
    }
    if (input.file.size > 2_000_000) {
      return { ok: false as const, message: 'Choose a file under 2 MB for this demo.' };
    }
    setBusy(true);
    try {
      const dataUrl = await readAsDataUrl(input.file);
      const extracted = await extractDocument(input.docType, input.file.name);
      const draft = draftFromExtraction(input.patientId, input.docType, {
        name: input.file.name,
        type: mime,
        dataUrl,
      }, extracted);
      setState((current) => ({
        ...current,
        drafts: [draft, ...current.drafts],
        notifications: [
          makeNotification({
            title: 'Simulated extraction ready',
            body: `${input.file.name} is waiting for doctor verification.`,
            href: '/doctor/verify',
            tone: 'info',
            patientId: input.patientId,
            scope: 'clinical',
          }),
          ...current.notifications,
        ].slice(0, 40),
      }));
      toast.success('Simulated extraction finished');
      return { ok: true as const, data: draft };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The simulation could not finish.';
      return { ok: false as const, message };
    } finally {
      setBusy(false);
    }
  }, []);

  const updateDraft = useCallback((id: string, patch: Partial<ScanDraft>) => {
    setState((current) => ({
      ...current,
      drafts: current.drafts.map((item) => (item.id === id ? { ...item, ...patch, id: item.id } : item)),
    }));
  }, []);

  const verifyDraft = useCallback(async (id: string, edits: Partial<ScanDraft>) => {
    const session = stateRef.current.session;
    if (session?.role !== 'doctor') {
      return { ok: false as const, message: 'Only the doctor demo can verify and sign.' };
    }
    const lock = `draft:${id}`;
    const existing = stateRef.current.drafts.find((item) => item.id === id);
    if (!existing) return { ok: false as const, message: 'That document is no longer in the queue.' };
    if (existing.status === 'verified' || verifiedLocks.current.has(lock)) {
      return { ok: false as const, message: 'This document is already verified.' };
    }
    verifiedLocks.current.add(lock);
    setBusy(true);
    await delay(500);
    let alerts: SafetyAlert[] = [];
    let missing = false;
    let already = false;
    setState((current) => {
      const result = commitDraftVerification(current, id, edits, session.name);
      alerts = result.alerts;
      missing = result.missing;
      already = result.already;
      if (result.missing || result.already) verifiedLocks.current.delete(lock);
      return result.state;
    });
    setBusy(false);
    if (missing) return { ok: false as const, message: 'That document is no longer in the queue.' };
    if (already) return { ok: false as const, message: 'This document is already verified.' };
    toast.success('Document verified, signed, and added to the timeline');
    announceAlerts(alerts, stateRef.current);
    return { ok: true as const, data: { alerts } };
  }, []);

  const reviewAlert = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      alerts: current.alerts.map((item) => (item.id === id ? { ...item, status: 'reviewed' } : item)),
    }));
    toast.success('Alert marked reviewed in the demo');
  }, []);

  const runScenario = useCallback(async (scenario: Parameters<typeof commitScenario>[1]) => {
    if (stateRef.current.session?.role !== 'doctor') {
      return { ok: false as const, message: 'Open the doctor demo to run a safety scenario.' };
    }
    setBusy(true);
    await delay(600);
    let alerts: SafetyAlert[] = [];
    let patientId = '';
    setState((current) => {
      const result = commitScenario(current, scenario);
      alerts = result.alerts;
      patientId = result.patientId;
      return result.state;
    });
    setBusy(false);
    toast.success('Demonstration scenario added to the chart');
    announceAlerts(alerts, stateRef.current);
    return { ok: true as const, data: { alerts, patientId } };
  }, []);

  const generateBrief = useCallback(async (patientId: string) => {
    const current = stateRef.current;
    const patient = current.patients.find((item) => item.id === patientId);
    if (!patient) return { ok: false as const, message: 'Choose a patient first.' };
    if (current.session?.role !== 'doctor') {
      return { ok: false as const, message: 'The doctor brief is part of the doctor demo.' };
    }
    setBusy(true);
    await delay(700);
    const latest = stateRef.current;
    const currentPatient = latest.patients.find((item) => item.id === patientId);
    if (!currentPatient) {
      setBusy(false);
      return { ok: false as const, message: 'Choose a patient first.' };
    }
    const variant = (latest.briefs[patientId]?.variant ?? -1) + 1;
    const brief = buildDoctorBrief(
      currentPatient,
      latest.records,
      latest.alerts,
      variant,
      latest.access[patientId] !== false,
    );
    setState((latest) => ({
      ...latest,
      briefs: { ...latest.briefs, [patientId]: brief },
    }));
    setBusy(false);
    toast.success('Doctor brief generated from demo templates');
    return { ok: true as const, data: { ...brief, generatedAt: nowISO() } };
  }, []);

  const setLastLookup = useCallback((cnic: string | null) => {
    setState((current) => ({ ...current, lastLookupCnic: cnic }));
  }, []);

  const setSpecificAccess = useCallback((patientId: string, allowed: boolean) => {
    const session = stateRef.current.session;
    if (session?.role !== 'patient' || session.patientId !== patientId) return;
    setState((current) => {
      const briefs = { ...current.briefs };
      delete briefs[patientId];
      return {
      ...current,
      briefs,
      access: { ...current.access, [patientId]: allowed },
      activities: [
        makeActivity(
          patientId,
          allowed ? 'Specific history shared' : 'Specific history hidden from doctors',
          allowed
            ? 'Doctors in this demo can view Specific History again.'
            : 'Doctors in this demo can view General History only.',
        ),
        ...current.activities,
      ].slice(0, 50),
      notifications: [
        makeNotification({
          title: allowed ? 'Specific history access on' : 'Specific history access off',
          body: allowed
            ? 'Doctor demo views can open both history layers.'
            : 'Doctor demo views now hide Specific History.',
          href: '/patient/history',
          tone: 'info',
          patientId,
          scope: 'general',
        }),
        ...current.notifications,
      ].slice(0, 40),
    };
    });
    toast.success(allowed
      ? 'Doctors can view Specific History in this demo'
      : 'Doctors can now see General History only');
  }, []);

  const canViewSpecific = useCallback((patientId: string) => {
    const session = stateRef.current.session;
    if (!session) return false;
    if (session.role === 'patient') return session.patientId === patientId;
    if (session.role === 'doctor') return stateRef.current.access[patientId] !== false;
    return false;
  }, []);

  const markRead = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => (item.id === id ? { ...item, read: true } : item)),
    }));
  }, []);

  const markAllRead = useCallback(() => {
    setState((current) => ({
      ...current,
      notifications: current.notifications.map((item) => ({ ...item, read: true })),
    }));
  }, []);

  const activePatient = state.session?.role === 'patient'
    ? state.patients.find((item) => item.id === state.session?.patientId) ?? null
    : state.patients.find((item) => item.id === state.selectedPatientId) ?? state.patients[0] ?? null;

  const authValue = useMemo(() => ({
    session: state.session,
    busy,
    pendingAuth: state.pendingAuth,
    settings: state.settings,
    login,
    logout,
    switchRole,
    register,
    requestPasswordOtp,
    verifyOtp,
    resetPassword,
    updateProfile,
    updateSettings,
    resetDemo,
  }), [
    state.session,
    state.pendingAuth,
    state.settings,
    busy,
    login,
    logout,
    switchRole,
    register,
    requestPasswordOtp,
    verifyOtp,
    resetPassword,
    updateProfile,
    updateSettings,
    resetDemo,
  ]);

  const patientValue = useMemo(() => ({
    patients: state.patients,
    selectedPatientId: state.selectedPatientId,
    selectedPatient: state.patients.find((item) => item.id === state.selectedPatientId) ?? null,
    activePatient,
    selectPatient,
    updateEmergencyContact,
    updatePatientBasics,
  }), [
    state.patients,
    state.selectedPatientId,
    activePatient,
    selectPatient,
    updateEmergencyContact,
    updatePatientBasics,
  ]);

  const medicalValue = useMemo(() => ({
    records: state.records,
    drafts: state.drafts,
    alerts: state.alerts,
    activities: state.activities,
    briefs: state.briefs,
    lastLookupCnic: state.lastLookupCnic,
    recordsFor,
    addRecord,
    updateRecord,
    verifyRecord,
    uploadDraft,
    updateDraft,
    verifyDraft,
    reviewAlert,
    runScenario,
    generateBrief,
    setLastLookup,
  }), [
    state.records,
    state.drafts,
    state.alerts,
    state.activities,
    state.briefs,
    state.lastLookupCnic,
    recordsFor,
    addRecord,
    updateRecord,
    verifyRecord,
    uploadDraft,
    updateDraft,
    verifyDraft,
    reviewAlert,
    runScenario,
    generateBrief,
    setLastLookup,
  ]);

  const accessValue = useMemo(() => ({
    access: state.access,
    setSpecificAccess,
    canViewSpecific,
  }), [state.access, setSpecificAccess, canViewSpecific]);

  const notificationValue = useMemo(() => ({
    notifications: state.notifications,
    unreadCount: state.notifications.filter((item) => !item.read).length,
    markRead,
    markAllRead,
  }), [state.notifications, markRead, markAllRead]);

  return (
    <AuthContext.Provider value={authValue}>
      <PatientContext.Provider value={patientValue}>
        <MedicalContext.Provider value={medicalValue}>
          <AccessContext.Provider value={accessValue}>
            <NotificationContext.Provider value={notificationValue}>
              {children}
            </NotificationContext.Provider>
          </AccessContext.Provider>
        </MedicalContext.Provider>
      </PatientContext.Provider>
    </AuthContext.Provider>
  );
}
