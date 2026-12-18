import type { AppNotification, Brief, MedicalRecord, Patient, Role, SafetyAlert } from 'src/types/pakhealth';

export function revealsSpecificHistory(patient: Patient, text: string) {
  const hay = text.toLowerCase();
  const named = patient.conditions.some((item) => (
    item.layer === 'specific' && hay.includes(item.name.toLowerCase())
  ));
  if (named) return true;
  const kidneyHidden = Boolean(patient.dialysisActive)
    || patient.conditions.some((item) => item.layer === 'specific' && /kidney|dialys/i.test(item.name));
  if (kidneyHidden && /kidney disease|kidney risk|renal-risk|hemodialysis|dialysis/.test(hay)) return true;
  const heartHidden = patient.conditions.some((item) => (
    item.layer === 'specific' && /heart|angina|ischemic|cardiac/i.test(item.name)
  ));
  return heartHidden && /ischemic heart|angina/.test(hay);
}

export function redactGeneralMention(patient: Patient, record: MedicalRecord): MedicalRecord {
  if (record.layer === 'specific') return record;
  const diagnosisHidden = revealsSpecificHistory(patient, record.diagnosis);
  const detailHidden = revealsSpecificHistory(
    patient,
    `${record.description} ${(record.medicines ?? []).map((item) => item.name).join(' ')}`,
  );
  if (!diagnosisHidden && !detailHidden) return record;
  return {
    ...record,
    diagnosis: diagnosisHidden ? 'General record' : record.diagnosis,
    description: detailHidden
      ? 'Some wording in this note is hidden because it mentions Specific History that is not shared.'
      : record.description,
  };
}

export function alertHiddenFromDoctor(patient: Patient, alert: SafetyAlert, specificAllowed: boolean) {
  if (specificAllowed) return false;
  const kidneyRule = alert.ruleId === 'kidney-risk' || alert.ruleId === 'kidney-nsaid';
  const kidneyHidden = Boolean(patient.dialysisActive)
    || patient.conditions.some((item) => item.layer === 'specific' && /kidney|dialys/i.test(item.name));
  if (kidneyRule && kidneyHidden) return true;
  return revealsSpecificHistory(
    patient,
    `${alert.title}\n${alert.history}\n${alert.trigger}\n${alert.explanation}\n${alert.action}`,
  );
}

export function briefHiddenFromDoctor(patient: Patient, brief: Brief, specificAllowed: boolean) {
  if (specificAllowed) return false;
  return revealsSpecificHistory(patient, `${brief.overview}\n${brief.history}\n${brief.risks}\n${brief.bullets.join('\n')}`);
}

export function notificationVisible(
  item: AppNotification,
  role: Role,
  patients: Patient[],
  access: Record<string, boolean>,
) {
  const href = item.href ?? '';
  const clinical = item.scope === 'clinical' || (
    item.scope !== 'general'
    && (href.startsWith('/doctor') || href.includes('/history') || href.includes('/scanner') || href.includes('/verify'))
  );
  if (role === 'paramedic') return !clinical;
  if (role !== 'doctor') return true;
  if (item.recordLayer === 'specific' && item.patientId && access[item.patientId] === false) return false;
  return !patients.some((patient) => (
    access[patient.id] === false && revealsSpecificHistory(patient, `${item.title} ${item.body}`)
  ));
}
