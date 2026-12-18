import type {
  Activity,
  AppNotification,
  MedicalRecord,
  PakState,
  RecordInput,
  SafetyAlert,
  ScanDraft,
  ScenarioId,
} from 'src/types/pakhealth';
import { applyRecordToPatient, recordFromDraft, recordFromInput } from 'src/services/pakhealth/mockMedicalRecordService';
import { buildScenarioRecord, evaluateSafety, scenarioPatientId } from 'src/services/pakhealth/mockSafetyService';
import { nowISO, uid } from 'src/utils/pakhealth/format';
import { layerForType } from 'src/utils/pakhealth/labels';

export function makeNotification(
  partial: Omit<AppNotification, 'id' | 'createdAt' | 'read'>,
): AppNotification {
  return {
    ...partial,
    id: uid('ntf'),
    createdAt: nowISO(),
    read: false,
  };
}

export function makeActivity(patientId: string, title: string, detail: string): Activity {
  return { id: uid('act'), patientId, title, detail, at: nowISO() };
}

export function commitRecord(
  state: PakState,
  record: MedicalRecord,
  title: string,
): { state: PakState; alerts: SafetyAlert[] } {
  const patient = state.patients.find((item) => item.id === record.patientId);
  if (!patient) return { state, alerts: [] };
  const alerts = evaluateSafety(patient, record);
  const top = alerts[0];
  const next: PakState = {
    ...state,
    patients: state.patients.map((item) => (
      item.id === patient.id ? applyRecordToPatient(item, record) : item
    )),
    records: [record, ...state.records],
    alerts: [...alerts, ...state.alerts],
    activities: [
      makeActivity(patient.id, title, record.diagnosis),
      ...state.activities,
    ].slice(0, 50),
    notifications: [
      makeNotification({
        title: top?.severity === 'critical' || top?.severity === 'high'
          ? 'Demonstration safety alert'
          : title,
        body: top ? top.title : record.diagnosis,
        href: top ? '/doctor/safety' : '/patient/history',
        tone: top?.severity === 'critical'
          ? 'critical'
          : top?.severity === 'high' || top?.severity === 'moderate'
            ? 'warning'
            : 'success',
        patientId: record.patientId,
        recordLayer: record.layer,
        scope: 'clinical',
      }),
      ...state.notifications,
    ].slice(0, 40),
  };
  return { state: next, alerts };
}

export function commitNewRecord(state: PakState, input: RecordInput, verifier?: string) {
  return commitRecord(state, recordFromInput(input, verifier), input.verificationStatus === 'verified'
    ? 'Record verified'
    : 'Record added for review');
}

export function commitDraftVerification(
  state: PakState,
  draftId: string,
  edits: Partial<ScanDraft>,
  verifier: string,
) {
  const existing = state.drafts.find((item) => item.id === draftId);
  if (!existing) {
    return { state, alerts: [] as SafetyAlert[], missing: true, already: false };
  }
  if (existing.status === 'verified') {
    return { state, alerts: [] as SafetyAlert[], missing: false, already: true };
  }
  const draft: ScanDraft = { ...existing, ...edits, status: 'verified' };
  const withDraft: PakState = {
    ...state,
    drafts: state.drafts.map((item) => (item.id === draftId ? draft : item)),
  };
  const committed = commitRecord(withDraft, recordFromDraft(draft, verifier), 'Document verified and signed');
  return { ...committed, missing: false, already: false };
}

export function commitRecordVerification(state: PakState, recordId: string, verifier: string) {
  const current = state.records.find((item) => item.id === recordId);
  if (!current) return { state, alerts: [] as SafetyAlert[], missing: true, already: false };
  if (current.verificationStatus === 'verified') {
    return { state, alerts: [] as SafetyAlert[], missing: false, already: true };
  }
  const record: MedicalRecord = {
    ...current,
    verificationStatus: 'verified',
    verifiedBy: verifier,
    verifiedAt: nowISO(),
  };
  const patient = state.patients.find((item) => item.id === record.patientId);
  const alerts = patient ? evaluateSafety(patient, record) : [];
  const next: PakState = {
    ...state,
    records: state.records.map((item) => (item.id === recordId ? record : item)),
    alerts: [...alerts, ...state.alerts],
    activities: [
      makeActivity(record.patientId, 'Record verified and signed', record.diagnosis),
      ...state.activities,
    ].slice(0, 50),
    notifications: [
      makeNotification({
        title: 'Record verified and signed',
        body: record.diagnosis,
        href: '/patient/history',
        tone: 'success',
        patientId: record.patientId,
        recordLayer: record.layer,
        scope: 'clinical',
      }),
      ...state.notifications,
    ].slice(0, 40),
  };
  return { state: next, alerts, missing: false, already: false };
}

export function commitRecordEdits(state: PakState, recordId: string, patch: Partial<MedicalRecord>) {
  const type = patch.type;
  return {
    ...state,
    records: state.records.map((item) => {
      if (item.id !== recordId) return item;
      return {
        ...item,
        ...patch,
        id: item.id,
        patientId: item.patientId,
        layer: type ? layerForType(type) : item.layer,
      };
    }),
  };
}

export function commitScenario(state: PakState, scenario: ScenarioId) {
  const patientId = scenarioPatientId(scenario);
  const record = buildScenarioRecord(scenario, patientId);
  const committed = commitRecord(
    { ...state, selectedPatientId: patientId },
    record,
    'Demonstration scenario filed',
  );
  return { ...committed, patientId };
}
