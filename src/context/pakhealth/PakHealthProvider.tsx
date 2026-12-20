import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { isBackendMode } from 'src/config/env';
import { DEMO_ACCOUNTS, DEMO_OTP } from 'src/data/pakhealth/accounts';
import { createRegisteredPatient } from 'src/data/pakhealth/patients';
import { createBackendState, createSeedState } from 'src/data/pakhealth/seed';
import { buildDoctorBrief } from 'src/services/pakhealth/mockDoctorBriefService';
import {
  accountByRole,
  loginWithPassword,
  requestDemoOtp,
  sessionFromAccount,
} from 'src/services/pakhealth/mockAuthService';
import { draftFromExtraction, extractDocument } from 'src/services/pakhealth/mockScannerService';
import { delay } from 'src/services/pakhealth/delay';
import { errorMessage, setUnauthorizedHandler } from 'src/services/api/apiClient';
import { getCurrentUser, login as backendLogin, logout as backendLogout, requestPasswordReset } from 'src/services/api/authApi';
import { registerPatient } from 'src/services/api/patientApi';
import { grantConsent, revokeConsent } from 'src/services/api/patientApi';
import {
  createMyMedicalRecord,
  createPatientMedicalRecord,
  rejectMedicalRecord,
  verifyMedicalRecord,
} from 'src/services/api/medicalRecordsApi';
import { extractReport, reviewReport } from 'src/services/api/scannerApi';
import { detectAlerts, evaluateMySafety, evaluatePatientSafety } from 'src/services/api/clinicalSafetyApi';
import { summarizeDoctorChart, summarizeMyChart } from 'src/services/api/doctorBriefApi';
import { askAssistant } from 'src/services/api/assistantApi';
import { consumeEmergencyToken as consumeBackendEmergencyToken, createEmergencyToken } from 'src/services/api/emergencyApi';
import {
  alertsFromBackend,
  alertsFromSafetyEngine,
  briefFromSummary,
  draftFromBackendExtraction,
  mapMedicalRecord,
  observationsFromLabs,
  sessionFromBackendUser,
  toSyntheticRecords,
} from 'src/services/api/adapters';
import { loadDoctorChart, loadDoctorPendingQueue, loadPatientChart } from 'src/services/api/backendData';
import { clearBackendSession, readBackendSession, writeBackendSession } from 'src/services/api/tokenStore';
import type { BackendLabResult, BackendAllergy } from 'src/services/api/types';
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
  if (isBackendMode()) return createBackendState();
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
  const backendLabs = useRef<BackendLabResult[]>([]);
  const backendAllergies = useRef<BackendAllergy[]>([]);
  stateRef.current = state;

  useEffect(() => {
    if (isBackendMode()) return;
    writeState(state);
  }, [state]);

  const applyChart = useCallback((chart: Awaited<ReturnType<typeof loadPatientChart>>, session: Session) => {
    backendLabs.current = chart.labs;
    backendAllergies.current = chart.allergies;
    setState((current) => ({
      ...current,
      session: { ...session, patientId: session.role === 'patient' ? chart.patient.id : session.patientId },
      patients: [chart.patient, ...current.patients.filter((item) => item.id !== chart.patient.id)],
      selectedPatientId: chart.patient.id,
      records: [
        ...chart.records,
        ...current.records.filter((item) => item.patientId !== chart.patient.id),
      ],
      access: { ...current.access, [chart.patient.id]: chart.specificHistoryVisible },
    }));
  }, []);

  const refreshBackendChart = useCallback(async (session: Session) => {
    if (session.role === 'patient') {
      const chart = await loadPatientChart(session.name);
      applyChart(chart, session);
      return chart;
    }
    return null;
  }, [applyChart]);

  useEffect(() => {
    if (!isBackendMode()) return undefined;
    setUnauthorizedHandler(() => {
      clearBackendSession();
      setState((current) => ({ ...createBackendState(), settings: current.settings }));
    });
    const stored = readBackendSession();
    if (!stored) return () => setUnauthorizedHandler(null);
    let live = true;
    setBusy(true);
    void (async () => {
      try {
        const me = await getCurrentUser();
        const session = sessionFromBackendUser({ ...me.user, email: stored.user.email });
        if (!live || !session) {
          clearBackendSession();
          return;
        }
        setState((current) => ({ ...current, session }));
        if (session.role === 'patient') await refreshBackendChart(session);
        if (session.role === 'doctor') {
          const pending = await loadDoctorPendingQueue();
          setState((current) => ({
            ...current,
            records: [
              ...pending,
              ...current.records.filter((item) => !pending.some((row) => row.id === item.id)),
            ],
          }));
        }
      } catch {
        if (live) {
          clearBackendSession();
          setState((current) => ({ ...current, session: null }));
        }
      } finally {
        if (live) setBusy(false);
      }
    })();
    return () => {
      live = false;
      setUnauthorizedHandler(null);
    };
  }, [refreshBackendChart]);

  useEffect(() => {
    if (!isBackendMode()) return undefined;
    const refreshLiveChart = () => {
      const session = stateRef.current.session;
      if (!session) return;
      if (session.role === 'patient') {
        void refreshBackendChart(session);
        return;
      }
      if (session.role === 'doctor' && stateRef.current.selectedPatientId) {
        void loadDoctorChart(stateRef.current.selectedPatientId).then((chart) => {
          applyChart(chart, session);
        }).catch(() => undefined);
      }
    };
    const timer = window.setInterval(refreshLiveChart, 20000);
    window.addEventListener('focus', refreshLiveChart);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshLiveChart);
    };
  }, [applyChart, refreshBackendChart]);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    setBusy(true);
    if (isBackendMode()) {
      try {
        const auth = await backendLogin({ email, password });
        const session = sessionFromBackendUser(auth.user);
        if (!session) {
          clearBackendSession();
          setBusy(false);
          return { ok: false as const, message: `The backend role "${auth.user.role}" is not supported by this dashboard.` };
        }
        writeBackendSession({
          accessToken: auth.access_token,
          refreshToken: auth.refresh_token,
          tokenType: auth.token_type,
          expiresAt: Date.now() + Math.max(auth.expires_in - 30, 30) * 1000,
          remember,
          user: auth.user,
        });
        const me = await getCurrentUser();
        const confirmed = sessionFromBackendUser({ ...me.user, email: auth.user.email }) ?? session;
        setState((current) => ({
          ...current,
          session: confirmed,
          settings: { ...current.settings, rememberSession: remember },
        }));
        if (confirmed.role === 'patient') {
          const chart = await refreshBackendChart(confirmed);
          setBusy(false);
          toast.success(`Welcome, ${confirmed.name}`);
          return {
            ok: true as const,
            session: { ...confirmed, patientId: chart?.patient.id },
          };
        }
        if (confirmed.role === 'doctor') {
          const pending = await loadDoctorPendingQueue();
          setState((current) => ({ ...current, records: pending }));
        }
        setBusy(false);
        toast.success(`Welcome, ${confirmed.name}`);
        return { ok: true as const, session: confirmed };
      } catch (error) {
        setBusy(false);
        return { ok: false as const, message: errorMessage(error, 'Sign-in failed.') };
      }
    }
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
  }, [refreshBackendChart]);

  const logout = useCallback(() => {
    if (isBackendMode()) {
      void backendLogout().catch(() => undefined).finally(() => {
        clearBackendSession();
        backendLabs.current = [];
        backendAllergies.current = [];
        setState((current) => ({ ...createBackendState(), settings: current.settings }));
        toast.success('Signed out. Local session data was cleared. Server token revocation depends on the backend logout response.');
      });
      return;
    }
    setState((current) => ({ ...current, session: null }));
    toast.success('Signed out of the demo');
  }, []);

  const switchRole = useCallback((role: Parameters<typeof accountByRole>[0]) => {
    if (isBackendMode()) {
      toast.error('Backend mode uses the signed-in account role. Role switching is disabled.');
      return;
    }
    const account = accountByRole(role);
    setState((current) => ({
      ...current,
      session: sessionFromAccount(account),
      selectedPatientId: account.patientId ?? current.selectedPatientId,
    }));
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    if (isBackendMode()) {
      if (input.role !== 'patient') {
        return { ok: false as const, message: 'The backend currently registers patient accounts only. Doctor and paramedic accounts must be created in Supabase.' };
      }
      if (!input.cnic?.trim()) {
        return { ok: false as const, message: 'CNIC is required for backend patient registration.' };
      }
      if (input.password.length < 10) {
        return { ok: false as const, message: 'Backend registration requires a password of at least 10 characters.' };
      }
      setBusy(true);
      try {
        await registerPatient({
          full_name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          password: input.password,
          cnic: input.cnic.trim(),
          blood_group: (input.bloodGroup as 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | undefined) ?? null,
          date_of_birth: input.dateOfBirth || null,
        });
        const auth = await backendLogin({ email: input.email.trim().toLowerCase(), password: input.password });
        const session = sessionFromBackendUser(auth.user);
        if (!session) {
          setBusy(false);
          return { ok: false as const, message: 'Registration succeeded, but the account role is not supported by this dashboard.' };
        }
        writeBackendSession({
          accessToken: auth.access_token,
          refreshToken: auth.refresh_token,
          tokenType: auth.token_type,
          expiresAt: Date.now() + Math.max(auth.expires_in - 30, 30) * 1000,
          remember: true,
          user: auth.user,
        });
        const chart = await loadPatientChart(session.name);
        applyChart(chart, session);
        setBusy(false);
        toast.success('Patient account created');
        return { ok: true as const, data: null };
      } catch (error) {
        setBusy(false);
        return { ok: false as const, message: errorMessage(error, 'Registration failed.') };
      }
    }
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
  }, [applyChart]);

  const requestPasswordOtp = useCallback(async (email: string) => {
    if (isBackendMode()) {
      setBusy(true);
      try {
        const result = await requestPasswordReset(email);
        setBusy(false);
        toast.message(result.message);
        return { ok: true as const, data: null };
      } catch (error) {
        setBusy(false);
        return { ok: false as const, message: errorMessage(error, 'Password reset could not be requested.') };
      }
    }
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
    if (isBackendMode()) {
      return { ok: false as const, message: 'OTP verification is not part of the current backend authentication contract.' };
    }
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
    if (isBackendMode()) {
      return { ok: false as const, message: 'Password reset is not available on the current backend.' };
    }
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
    if (isBackendMode()) {
      toast.error('Backend mode does not restore demonstration seed data.');
      return;
    }
    verifiedLocks.current.clear();
    setState(createSeedState());
    toast.success('Demonstration data restored');
  }, []);

  const selectPatient = useCallback((id: string) => {
    setState((current) => ({ ...current, selectedPatientId: id }));
    if (isBackendMode() && stateRef.current.session?.role === 'doctor' && id) {
      void (async () => {
        try {
          const chart = await loadDoctorChart(id);
          applyChart(chart, stateRef.current.session as Session);
        } catch (error) {
          toast.error(errorMessage(error, 'The patient chart could not be loaded.'));
        }
      })();
    }
  }, [applyChart]);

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
    if (isBackendMode()) {
      setBusy(true);
      try {
        const payload = {
          history_layer: input.type === 'blood-pressure' || input.type === 'blood-sugar' || input.type === 'seasonal-illness' || input.type === 'fever-flu' || input.type === 'outpatient-visit'
            ? 'general' as const
            : 'specific' as const,
          record_category: input.type,
          title: input.diagnosis || input.type,
          description: input.description,
          record_data: {
            doctor_name: input.doctorName,
            facility: input.facility,
            medicines: input.medicines ?? [],
            labs: input.labs ?? [],
          },
          source_type: 'manual' as const,
          record_date: input.date,
        };
        const created = session.role === 'doctor'
          ? await createPatientMedicalRecord(input.patientId, payload)
          : await createMyMedicalRecord(payload);
        const mapped = mapMedicalRecord(created);
        setState((current) => ({
          ...current,
          records: [mapped, ...current.records.filter((item) => item.id !== mapped.id)],
        }));
        if (session.role === 'patient') await refreshBackendChart(session);
        setBusy(false);
        toast.success('Record saved as pending verification');
        return { ok: true as const, data: { alerts: [] } };
      } catch (error) {
        setBusy(false);
        return { ok: false as const, message: errorMessage(error, 'The record could not be saved.') };
      }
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
  }, [refreshBackendChart]);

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
    if (isBackendMode()) {
      setBusy(true);
      try {
        const updated = await verifyMedicalRecord(id);
        const mapped = mapMedicalRecord(updated, backendLabs.current);
        setState((current) => ({
          ...current,
          records: current.records.map((item) => (item.id === id ? mapped : item)),
        }));
        setBusy(false);
        toast.success('Record verified. This is doctor verification, not AI extraction.');
        return { ok: true as const, data: { alerts: [] } };
      } catch (error) {
        setBusy(false);
        return { ok: false as const, message: errorMessage(error, 'The record could not be verified.') };
      }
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

  const rejectRecord = useCallback(async (id: string, reason?: string) => {
    const session = stateRef.current.session;
    if (session?.role !== 'doctor') {
      return { ok: false as const, message: 'Only a doctor can reject a pending record.' };
    }
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Record rejection is available in backend mode.' };
    }
    setBusy(true);
    try {
      const updated = await rejectMedicalRecord(id, reason);
      const mapped = mapMedicalRecord(updated, backendLabs.current);
      setState((current) => ({
        ...current,
        records: current.records.map((item) => (item.id === id ? mapped : item)),
      }));
      toast.success('Record rejected. Patient confirmation is not doctor verification.');
      return { ok: true as const, data: null };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'The record could not be rejected.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const uploadDraft = useCallback(async (input: { patientId: string; docType: ScanDraft['docType']; file: File }) => {
    if (isBackendMode()) {
      const session = stateRef.current.session;
      if (session?.role !== 'patient') {
        return { ok: false as const, message: 'The backend extraction endpoint is limited to authenticated patients.' };
      }
      const mime = input.file.type === 'image/jpg' ? 'image/jpeg' : input.file.type;
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mime)) {
        return { ok: false as const, message: 'Use a JPG, JPEG, PNG, WebP, or PDF file.' };
      }
      if (input.file.size > 15 * 1024 * 1024) {
        return { ok: false as const, message: 'The backend accepts files up to 15 MB.' };
      }
      setBusy(true);
      try {
        const dataUrl = await readAsDataUrl(input.file);
        const extracted = await extractReport(input.file);
        const draft = draftFromBackendExtraction(session.patientId ?? input.patientId, input.file, dataUrl, extracted);
        setState((current) => ({
          ...current,
          drafts: [draft, ...current.drafts.filter((item) => item.id !== draft.id)],
        }));
        toast.success('Extraction draft is ready for patient review. It is not doctor-verified.');
        return { ok: true as const, data: draft };
      } catch (error) {
        return { ok: false as const, message: errorMessage(error, 'Document extraction failed.') };
      } finally {
        setBusy(false);
      }
    }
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

  const confirmDraft = useCallback(async (id: string, edits: Partial<ScanDraft>) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Patient confirmation against the backend is available only in backend mode.' };
    }
    const session = stateRef.current.session;
    if (session?.role !== 'patient') {
      return { ok: false as const, message: 'Only the patient can confirm an extracted report.' };
    }
    const existing = stateRef.current.drafts.find((item) => item.id === id);
    if (!existing?.backendDraftId) {
      return { ok: false as const, message: 'That extraction draft is no longer available.' };
    }
    const merged = { ...existing, ...edits };
    setBusy(true);
    try {
      const result = await reviewReport({
        draft_id: existing.backendDraftId,
        document_type: (merged.documentType as 'lab_report' | 'prescription' | 'discharge_summary' | 'medical_certificate' | 'other' | 'unknown') || 'unknown',
        patient_name: merged.patientName || null,
        report_date: merged.reportDate || null,
        facility_name: merged.facilityName || merged.doctorName || null,
        history_layer: 'specific',
        lab_results: merged.labs.map((item) => ({
          test_name: item.name,
          result: item.result,
          unit: item.unit || null,
          reference_range: item.referenceRange || null,
          reported_flag: item.abnormal ? 'ABNORMAL' : null,
        })),
        medications: (merged.medications?.length ? merged.medications : [{
          name: merged.medicineName,
          dosage: merged.dosage,
          frequency: merged.frequency,
          duration: merged.duration,
        }]).filter((item) => item.name.trim().length >= 2).map((item) => ({
          name: item.name,
          strength: null,
          dosage: item.dosage || null,
          route: null,
          frequency: item.frequency || null,
          duration: item.duration || null,
        })),
        other_fields: [],
        uncertain_items: merged.notes ? [merged.notes] : [],
        patient_confirmed: true,
      });
      setState((current) => ({
        ...current,
        drafts: current.drafts.map((item) => (item.id === id ? { ...merged, status: 'confirmed' } : item)),
      }));
      await refreshBackendChart(session);
      toast.success(result.message || 'Patient-confirmed report saved as pending verification.');
      return { ok: true as const, data: { recordId: result.data.medical_record?.id } };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'The report could not be confirmed.') };
    } finally {
      setBusy(false);
    }
  }, [refreshBackendChart]);

  const verifyDraft = useCallback(async (id: string, edits: Partial<ScanDraft>) => {
    const session = stateRef.current.session;
    if (isBackendMode()) {
        return { ok: false as const, message: 'Patient confirmation is not doctor verification. A doctor must review the pending record from the verification queue.' };
    }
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

  const runBackendAlerts = useCallback(async () => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Backend alert detection is available only in backend mode.' };
    }
    const session = stateRef.current.session;
    if (session?.role !== 'patient' || !session.patientId) {
      return { ok: false as const, message: 'The current backend alert endpoint is limited to the signed-in patient.' };
    }
    const observations = observationsFromLabs(backendLabs.current);
    if (!observations.length) {
      return { ok: false as const, message: 'No laboratory results are available to send to detect-alerts.' };
    }
    setBusy(true);
    try {
      const response = await detectAlerts(observations);
      const alerts = alertsFromBackend(session.patientId, response);
      setState((current) => ({ ...current, alerts }));
      toast.message(response.data.disclaimer);
      return { ok: true as const, data: { alerts } };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'Alert detection failed.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const explainWithAssistant = useCallback(async (question: string) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'The backend assistant is available only in backend mode.' };
    }
    const session = stateRef.current.session;
    if (session?.role !== 'patient') {
      return { ok: false as const, message: 'The current assistant endpoint is limited to the signed-in patient.' };
    }
    const records = toSyntheticRecords(stateRef.current.records, backendLabs.current, backendAllergies.current);
    if (!records.length) {
      return { ok: false as const, message: 'Add at least one record before asking the assistant.' };
    }
    setBusy(true);
    try {
      const response = await askAssistant(question, records);
      return { ok: true as const, data: `${response.data.answer}\n\n${response.data.disclaimer}` };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'The assistant request failed.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const loadDoctorPatient = useCallback(async (patientId: string) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'CNIC lookup is used in backend mode.' };
    }
    if (stateRef.current.session?.role !== 'doctor') {
      return { ok: false as const, message: 'Only a doctor can open a patient chart.' };
    }
    setBusy(true);
    try {
      const chart = await loadDoctorChart(patientId);
      applyChart(chart, stateRef.current.session);
      return { ok: true as const, data: null };
    } catch (error) {
      setState((current) => ({
        ...current,
        records: current.records.filter((item) => item.patientId !== patientId),
        access: { ...current.access, [patientId]: false },
      }));
      return { ok: false as const, message: errorMessage(error, 'The patient chart could not be loaded.') };
    } finally {
      setBusy(false);
    }
  }, [applyChart]);

  const issueEmergencyToken = useCallback(async () => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Emergency tokens are issued by the backend in backend mode.' };
    }
    if (stateRef.current.session?.role !== 'patient') {
      return { ok: false as const, message: 'Only the patient can create an emergency token.' };
    }
    setBusy(true);
    try {
      const created = await createEmergencyToken({ expires_in_minutes: 15 });
      return {
        ok: true as const,
        data: { token: created.emergency_token, tokenId: created.token_id, expiresAt: created.expires_at },
      };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'The emergency token could not be created.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const consumeEmergencyToken = useCallback(async (token: string) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Backend emergency access is available only in backend mode.' };
    }
    const role = stateRef.current.session?.role;
    if (role !== 'doctor' && role !== 'paramedic') {
      return { ok: false as const, message: 'Emergency token consumption requires a doctor or paramedic account.' };
    }
    setBusy(true);
    try {
      const result = await consumeBackendEmergencyToken(token);
      const conditions = result.critical_conditions ?? [];
      return {
        ok: true as const,
        data: {
          name: result.patient.full_name,
          bloodGroup: result.patient.blood_group ?? 'Not recorded',
          severeAllergies: (result.critical_allergies ?? result.active_allergies.filter((item) => item.severity === 'severe')).map((item) => item.allergen),
          cardiac: conditions,
          dialysis: conditions.find((item) => item.toLowerCase().includes('dialysis')) ?? null,
          emergencyContact: {
            name: result.emergency_contact?.name || 'Not recorded',
            relation: result.emergency_contact?.relation || '',
            phone: result.emergency_contact?.phone || '',
          },
        },
      };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'Emergency access failed.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const runScenario = useCallback(async (scenario: Parameters<typeof commitScenario>[1]) => {
    if (isBackendMode()) {
      const session = stateRef.current.session;
      const patientId = stateRef.current.selectedPatientId;
      if (session?.role === 'patient' && session.patientId) {
        setBusy(true);
        try {
          const response = await evaluateMySafety();
          const alerts = alertsFromSafetyEngine(session.patientId, response);
          setState((current) => ({ ...current, alerts }));
          toast.message(response.disclaimer);
          return { ok: true as const, data: { alerts, patientId: session.patientId } };
        } catch (error) {
          return { ok: false as const, message: errorMessage(error, 'Safety evaluation failed.') };
        } finally {
          setBusy(false);
        }
      }
      if (session?.role !== 'doctor' || !patientId) {
        return { ok: false as const, message: 'Open a consented patient chart before evaluating backend safety rules.' };
      }
      setBusy(true);
      try {
        const response = await evaluatePatientSafety(patientId);
        const alerts = alertsFromSafetyEngine(patientId, response);
        setState((current) => ({ ...current, alerts }));
        toast.message(`${response.disclaimer} Scenario buttons request the same live rule engine; they do not inject scripted demo records.`);
        return { ok: true as const, data: { alerts, patientId } };
      } catch (error) {
        return { ok: false as const, message: errorMessage(error, 'Safety evaluation failed.') };
      } finally {
        setBusy(false);
      }
    }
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
    if (isBackendMode()) {
      if (current.session?.role === 'patient' && !current.records.length) {
        return { ok: false as const, message: 'Add at least one record before requesting a summary.' };
      }
      setBusy(true);
      try {
        const response = current.session?.role === 'doctor'
          ? await summarizeDoctorChart(patientId)
          : await summarizeMyChart();
        const brief = briefFromSummary(patientId, response);
        setState((latest) => ({
          ...latest,
          briefs: { ...latest.briefs, [patientId]: brief },
        }));
        toast.success('History summary generated. It was not saved by the backend.');
        return { ok: true as const, data: brief };
      } catch (error) {
        return { ok: false as const, message: errorMessage(error, 'History summarisation failed.') };
      } finally {
        setBusy(false);
      }
    }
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

  const grantDoctorConsent = useCallback(async (doctorProfileId: string) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Doctor-specific consent is used in backend mode.' };
    }
    setBusy(true);
    try {
      await grantConsent(doctorProfileId.trim());
      toast.success('Specific History access granted to that doctor.');
      return { ok: true as const, data: null };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'Consent could not be granted.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const revokeDoctorConsent = useCallback(async (doctorProfileId: string) => {
    if (!isBackendMode()) {
      return { ok: false as const, message: 'Doctor-specific consent is used in backend mode.' };
    }
    setBusy(true);
    try {
      await revokeConsent(doctorProfileId.trim());
      toast.success('Specific History access revoked for that doctor.');
      return { ok: true as const, data: null };
    } catch (error) {
      return { ok: false as const, message: errorMessage(error, 'Consent could not be revoked.') };
    } finally {
      setBusy(false);
    }
  }, []);

  const setSpecificAccess = useCallback((patientId: string, allowed: boolean) => {
    if (isBackendMode()) {
      toast.error('Backend consent is granted per doctor profile ID. Use the doctor ID form on Medical History.');
      return;
    }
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
    rejectRecord,
    uploadDraft,
    updateDraft,
    verifyDraft,
    confirmDraft,
    reviewAlert,
    runScenario,
    generateBrief,
    runBackendAlerts,
    explainWithAssistant,
    loadDoctorPatient,
    issueEmergencyToken,
    consumeEmergencyToken,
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
    rejectRecord,
    uploadDraft,
    updateDraft,
    verifyDraft,
    confirmDraft,
    reviewAlert,
    runScenario,
    generateBrief,
    runBackendAlerts,
    explainWithAssistant,
    loadDoctorPatient,
    issueEmergencyToken,
    consumeEmergencyToken,
    setLastLookup,
  ]);

  const accessValue = useMemo(() => ({
    access: state.access,
    setSpecificAccess,
    grantDoctorConsent,
    revokeDoctorConsent,
    canViewSpecific,
  }), [state.access, setSpecificAccess, grantDoctorConsent, revokeDoctorConsent, canViewSpecific]);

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
