import type {
  Allergy,
  Brief,
  LabValue,
  MedicalRecord,
  MedicineLine,
  Patient,
  RecordType,
  Role,
  SafetyAlert,
  ScanDraft,
  Session,
} from 'src/types/pakhealth';

import type {
  BackendAllergy,
  BackendLabResult,
  BackendMedicalRecord,
  BackendPrescription,
  BackendUser,
  BackendVital,
  DetectAlertsResponse,
  ExtractReportResponse,
  HistorySummaryResponse,
  MedicalReportExtraction,
  SyntheticHistoryRecord,
} from './types';

const CATEGORY_TO_TYPE: Record<string, RecordType> = {
  laboratory_report: 'lab-report',
  lab_report: 'lab-report',
  prescription: 'prescription',
  discharge_summary: 'outpatient-visit',
  medical_certificate: 'outpatient-visit',
  other_document: 'outpatient-visit',
};

export function mapBackendRole(role: string): Role | null {
  if (role === 'patient' || role === 'doctor' || role === 'paramedic') return role;
  return null;
}

export function sessionFromBackendUser(user: BackendUser, patientId?: string): Session | null {
  const role = mapBackendRole(user.role);
  if (!role) return null;
  return {
    userId: user.id,
    name: user.full_name,
    email: user.email ?? '',
    role,
    patientId,
    phone: '',
    city: '',
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export function mapMedicines(recordData: Record<string, unknown>): MedicineLine[] {
  const review = asRecord(recordData.review);
  const source = asArray(recordData.medications).length
    ? asArray(recordData.medications)
    : asArray(review.medications);
  return source.map((item) => {
    const row = asRecord(item);
    return {
      name: text(row.name) || text(row.medicine_name),
      dosage: text(row.dosage) || text(row.strength),
      frequency: text(row.frequency),
      duration: text(row.duration),
    };
  }).filter((item) => item.name);
}

export function mapLabsFromRecord(recordData: Record<string, unknown>, labs: BackendLabResult[], recordId: string): LabValue[] {
  const attached = labs.filter((item) => item.medical_record_id === recordId);
  if (attached.length) {
    return attached.map((item) => ({
      name: item.test_name,
      result: item.value_numeric != null ? String(item.value_numeric) : (item.value_text ?? ''),
      unit: item.unit ?? '',
      referenceRange: text(item.reference_range?.reported_text),
      abnormal: item.is_abnormal === true,
    }));
  }
  const review = asRecord(recordData.review);
  const extraction = asRecord(recordData.extraction);
  const source = asArray(review.lab_results).length
    ? asArray(review.lab_results)
    : asArray(extraction.lab_results);
  return source.map((item) => {
    const row = asRecord(item);
    const flag = text(row.reported_flag).toUpperCase();
    return {
      name: text(row.test_name),
      result: text(row.result),
      unit: text(row.unit),
      referenceRange: text(row.reference_range),
      abnormal: ['H', 'L', 'HIGH', 'LOW', 'ABNORMAL', 'CRITICAL'].includes(flag),
    };
  }).filter((item) => item.name);
}

export function mapMedicalRecord(row: BackendMedicalRecord, labs: BackendLabResult[] = []): MedicalRecord {
  const recordData = asRecord(row.record_data);
  const review = asRecord(recordData.review);
  const extraction = asRecord(recordData.extraction);
  const facility = text(review.facility_name) || text(extraction.facility_name);
  return {
    id: row.id,
    patientId: row.patient_id,
    layer: row.history_layer,
    type: CATEGORY_TO_TYPE[row.record_category] ?? 'outpatient-visit',
    date: row.record_date,
    diagnosis: row.title,
    condition: text(recordData.condition) || undefined,
    doctorName: '',
    facility,
    description: row.description ?? '',
    attachments: [],
    verificationStatus: row.verification_status === 'verified'
      ? 'verified'
      : row.verification_status === 'rejected'
        ? 'rejected'
        : 'pending',
    medicines: mapMedicines(recordData),
    labs: mapLabsFromRecord(recordData, labs, row.id),
    verifiedBy: row.verified_by ?? undefined,
    verifiedAt: row.verified_at ?? undefined,
  };
}

export function mapAllergy(row: BackendAllergy): Allergy {
  return {
    name: row.allergen,
    severity: row.severity === 'severe' ? 'severe' : 'moderate',
  };
}

export function conditionsFromRecords(records: MedicalRecord[]): Patient['conditions'] {
  return records
    .filter((item) => item.verificationStatus === 'verified' && Boolean(item.condition))
    .map((item) => ({
      id: item.id,
      name: item.condition as string,
      since: item.date,
      status: 'active' as const,
      severity: item.layer === 'specific' ? 'high' as const : 'moderate' as const,
      layer: item.layer,
    }));
}

export function emptyPatient(partial: Partial<Patient> & Pick<Patient, 'id' | 'name'>): Patient {
  return {
    cnic: '',
    bloodGroup: '',
    age: 0,
    gender: 'Female',
    dob: '',
    city: '',
    phone: '',
    emergencyContact: { name: '', relation: '', phone: '' },
    lastCheckup: '',
    allergies: [],
    conditions: [],
    activeMedications: [],
    emergencyId: '',
    cardiacActive: [],
    dialysisActive: null,
    vitals: { bp: [], glucose: [], hba1c: [] },
    ...partial,
  };
}

export function applyVitals(patient: Patient, vitals: BackendVital[]): Patient {
  const bpDates = new Map<string, { date: string; systolic: number; diastolic: number }>();
  const glucose: Patient['vitals']['glucose'] = [];
  for (const row of vitals) {
    const date = row.recorded_at;
    const value = Number(row.value);
    if (row.reading_type === 'bp_systolic' || row.reading_type === 'bp_diastolic') {
      const current = bpDates.get(date) ?? { date, systolic: 0, diastolic: 0 };
      if (row.reading_type === 'bp_systolic') current.systolic = value;
      else current.diastolic = value;
      bpDates.set(date, current);
    }
    if (row.reading_type === 'blood_glucose') {
      glucose.push({ date, fasting: value });
    }
  }
  return {
    ...patient,
    vitals: {
      ...patient.vitals,
      bp: [...bpDates.values()]
        .filter((item) => item.systolic > 0 && item.diastolic > 0)
        .sort((a, b) => a.date.localeCompare(b.date)),
      glucose: glucose.sort((a, b) => a.date.localeCompare(b.date)),
    },
  };
}

export function applyLabs(patient: Patient, labs: BackendLabResult[]): Patient {
  const hba1c = labs
    .filter((item) => /hba1c/i.test(item.test_name) && item.value_numeric !== null && item.value_numeric !== '')
    .map((item) => ({ date: item.measured_at, value: Number(item.value_numeric) }))
    .filter((item) => Number.isFinite(item.value))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    ...patient,
    vitals: {
      ...patient.vitals,
      hba1c,
    },
  };
}

export function applyPrescriptions(patient: Patient, prescriptions: BackendPrescription[]): Patient {
  return {
    ...patient,
    activeMedications: prescriptions.flatMap((item) => item.items.map((line) => ({
      name: line.medicine_name,
      dose: line.dosage ?? line.strength ?? '',
      frequency: line.frequency ?? '',
    }))),
  };
}

function extractionFromDraft(response: ExtractReportResponse): MedicalReportExtraction {
  const medicalRecord = asRecord(response.draft.medical_record);
  const recordData = asRecord(medicalRecord.record_data);
  const extraction = asRecord(recordData.extraction);
  return {
    document_type: (text(extraction.document_type) || 'unknown') as MedicalReportExtraction['document_type'],
    full_text: text(extraction.full_text),
    patient_name: text(extraction.patient_name) || null,
    report_date: text(extraction.report_date) || null,
    facility_name: text(extraction.facility_name) || null,
    lab_results: asArray(extraction.lab_results).map((item) => {
      const row = asRecord(item);
      return {
        test_name: text(row.test_name),
        result: text(row.result),
        unit: text(row.unit) || null,
        reference_range: text(row.reference_range) || null,
        reported_flag: text(row.reported_flag) || null,
        source_text: text(row.source_text),
      };
    }),
    medications: (response.draft.medications_for_review?.length
      ? response.draft.medications_for_review
      : asArray(extraction.medications).map((item) => {
        const row = asRecord(item);
        return {
          name: text(row.name),
          strength: text(row.strength) || null,
          dosage: text(row.dosage) || null,
          route: text(row.route) || null,
          frequency: text(row.frequency) || null,
          duration: text(row.duration) || null,
        };
      })),
    other_fields: [],
    uncertain_items: response.draft.uncertain_items ?? [],
  };
}

export function draftFromBackendExtraction(
  patientId: string,
  file: File,
  dataUrl: string | null,
  response: ExtractReportResponse,
): ScanDraft {
  const extraction = extractionFromDraft(response);
  const firstMedicine = extraction.medications[0];
  const docType = extraction.document_type === 'lab_report'
    ? 'lab-report'
    : extraction.document_type === 'prescription'
      ? 'prescription'
      : 'medical-document';
  return {
    id: response.draft_id,
    patientId,
    docType,
    fileName: file.name,
    mime: file.type,
    dataUrl,
    confidence: 0,
    status: 'extracted',
    simulated: false,
    medicineName: firstMedicine?.name ?? '',
    dosage: firstMedicine?.dosage ?? firstMedicine?.strength ?? '',
    frequency: firstMedicine?.frequency ?? '',
    duration: firstMedicine?.duration ?? '',
    doctorName: '',
    diagnosis: extraction.document_type,
    labs: extraction.lab_results.map((item) => ({
      name: item.test_name,
      result: item.result,
      unit: item.unit ?? '',
      referenceRange: item.reference_range ?? '',
      abnormal: ['H', 'L', 'HIGH', 'LOW', 'ABNORMAL', 'CRITICAL'].includes((item.reported_flag ?? '').toUpperCase()),
    })),
    notes: extraction.uncertain_items.join('; '),
    createdAt: new Date().toISOString(),
    backendDraftId: response.draft_id,
    draftExpiresAt: response.draft_expires_at,
    documentType: extraction.document_type,
    facilityName: extraction.facility_name ?? '',
    reportDate: extraction.report_date ?? '',
    patientName: extraction.patient_name ?? '',
    medications: extraction.medications.map((item) => ({
      name: item.name,
      dosage: item.dosage ?? item.strength ?? '',
      frequency: item.frequency ?? '',
      duration: item.duration ?? '',
    })),
  };
}

function mapSafetySeverity(severity: string): SafetyAlert['severity'] {
  if (severity === 'critical') return 'critical';
  if (severity === 'high') return 'high';
  if (severity === 'medium' || severity === 'moderate') return 'moderate';
  return 'informational';
}

export function alertsFromSafetyEngine(patientId: string, response: import('./types').SafetyEvaluateResponse): SafetyAlert[] {
  return response.alerts.map((item) => ({
    id: `${item.rule_id}-${item.source_record_ids.join('-')}`,
    patientId,
    severity: mapSafetySeverity(item.severity),
    title: item.title,
    history: JSON.stringify(item.evidence),
    trigger: item.rule_id,
    explanation: `${item.explanation} ${response.disclaimer}`,
    action: item.urgency === 'urgent'
      ? 'Urgent warning. A qualified clinician must review the source records. This is not a treatment instruction.'
      : 'Informational alert. A qualified clinician must review the source records.',
    createdAt: new Date().toISOString(),
    status: 'open',
    ruleId: item.rule_id,
  }));
}

export function alertsFromBackend(patientId: string, response: DetectAlertsResponse): SafetyAlert[] {
  return response.data.alerts.map((item, index) => ({
    id: `${item.record_id}-${item.indicator_type}-${index}`,
    patientId,
    severity: item.indicator_type === 'reported_abnormal_flag' ? 'high' : 'moderate',
    title: `${item.test_name}: ${item.indicator_type.split('_').join(' ')}`,
    history: item.source_text || 'Supplied laboratory observation',
    trigger: item.indicator_type,
    explanation: `${item.description} ${response.data.disclaimer}`,
    action: 'Review the source report with a clinician. This is not a diagnosis.',
    createdAt: new Date().toISOString(),
    status: 'open',
    ruleId: item.indicator_type,
  }));
}

export function briefFromSummary(patientId: string, response: HistorySummaryResponse): Brief {
  const facts = response.summary.documented_facts;
  const missing = response.summary.missing_or_unclear_information;
  return {
    patientId,
    overview: response.summary.overall_summary,
    history: facts.join(' ') || response.summary.timeline.map((item) => item.summary).join(' '),
    risks: missing.join(' ') || 'No additional missing-information notes were returned.',
    bullets: [
      response.summary.overall_summary,
      facts[0] || response.summary.timeline[0]?.summary || 'No documented fact was returned.',
      missing[0] || 'Review the source records before relying on this summary.',
    ],
    generatedAt: new Date().toISOString(),
    variant: 0,
  };
}

export function toSyntheticRecords(
  records: MedicalRecord[],
  labs: BackendLabResult[],
  allergies: BackendAllergy[],
): SyntheticHistoryRecord[] {
  const mapped: SyntheticHistoryRecord[] = records.slice(0, 30).map((item) => ({
    record_id: item.id.slice(0, 80),
    record_date: item.date,
    record_type: 'medical_record',
    title: item.diagnosis.slice(0, 200) || 'Medical record',
    details: {
      layer: item.layer,
      description: item.description,
      verification_status: item.verificationStatus,
      medicines: item.medicines ?? [],
      labs: item.labs ?? [],
    },
  }));
  for (const lab of labs.slice(0, 10)) {
    mapped.push({
      record_id: lab.id.slice(0, 80),
      record_date: lab.measured_at,
      record_type: 'lab_result',
      title: lab.test_name.slice(0, 200),
      details: {
        value_numeric: lab.value_numeric,
        value_text: lab.value_text,
        unit: lab.unit,
        reference_range: lab.reference_range,
        is_abnormal: lab.is_abnormal,
      },
    });
  }
  for (const allergy of allergies.slice(0, 10)) {
    mapped.push({
      record_id: allergy.id.slice(0, 80),
      record_type: 'allergy',
      title: allergy.allergen.slice(0, 200),
      details: {
        reaction: allergy.reaction,
        severity: allergy.severity,
        is_active: allergy.is_active,
      },
    });
  }
  return mapped.slice(0, 50);
}

export function observationsFromLabs(labs: BackendLabResult[]) {
  return labs.slice(0, 100).map((item) => {
    const rangeText = text(item.reference_range?.reported_text);
    const match = rangeText.match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
    const numeric = item.value_numeric == null ? null : Number(item.value_numeric);
    return {
      record_id: item.id.slice(0, 80),
      test_name: item.test_name,
      numeric_value: Number.isFinite(numeric) ? numeric : null,
      unit: item.unit,
      reference_low: match ? Number(match[1]) : null,
      reference_high: match ? Number(match[2]) : null,
      reported_flag: item.is_abnormal === true ? 'ABNORMAL' : null,
      source_text: rangeText,
    };
  }).filter((item) => item.test_name.length >= 2);
}
