export type BackendRole = 'patient' | 'doctor' | 'paramedic' | 'admin';

export interface BackendUser {
  id: string;
  full_name: string;
  email?: string;
  role: BackendRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: BackendUser;
}

export interface MeResponse {
  status: string;
  user: {
    id: string;
    full_name: string;
    role: BackendRole;
  };
}

export interface PatientRegistrationRequest {
  full_name: string;
  email: string;
  password: string;
  cnic: string;
  blood_group?: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | null;
  date_of_birth?: string | null;
}

export interface PatientRegistrationResponse {
  patient_id: string;
  profile_id: string;
  email: string;
  cnic_last4: string;
  status: string;
  message: string;
}

export interface BackendMedicalRecord {
  id: string;
  patient_id: string;
  history_layer: 'general' | 'specific';
  record_category: string;
  title: string;
  description: string | null;
  record_data: Record<string, unknown>;
  source_type: string;
  verification_status: string;
  record_date: string;
  created_at?: string;
  created_by?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  source_document_path?: string | null;
}

export interface PatientTimelineResponse {
  patient_id: string;
  viewer_role: string;
  general_history: BackendMedicalRecord[];
  specific_history: BackendMedicalRecord[];
  specific_history_visible: boolean;
  total_records: number;
}

export interface MedicalRecordCreate {
  history_layer?: 'general' | 'specific';
  record_category: string;
  title: string;
  description?: string | null;
  record_data?: Record<string, unknown>;
  source_type?: 'manual' | 'prescription_scan' | 'lab_scan' | 'import';
  source_document_path?: string | null;
  record_date?: string | null;
}

export interface BackendAllergy {
  id: string;
  patient_id: string;
  allergen: string;
  reaction: string | null;
  severity: 'mild' | 'moderate' | 'severe' | 'unknown';
  is_active: boolean;
  created_at?: string;
}

export interface AllergyCreate {
  allergen: string;
  reaction?: string | null;
  severity?: 'mild' | 'moderate' | 'severe' | 'unknown';
}

export interface BackendLabResult {
  id: string;
  patient_id: string;
  medical_record_id: string;
  test_name: string;
  value_numeric: number | string | null;
  value_text: string | null;
  unit: string | null;
  reference_range: Record<string, unknown>;
  is_abnormal: boolean | null;
  measured_at: string;
}

export interface BackendVital {
  id: string;
  patient_id: string;
  reading_type: string;
  value: number | string;
  unit: string;
  recorded_at: string;
}

export interface BackendPrescriptionItem {
  id: string;
  prescription_id: string;
  medicine_name: string;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  strength: string | null;
}

export interface BackendPrescription {
  id: string;
  patient_id: string;
  medical_record_id: string;
  status: string;
  items: BackendPrescriptionItem[];
}

export interface ConsentResponse {
  status: string;
  doctor_id: string;
  doctor_name?: string;
  specific_history_access: boolean;
}

export interface ConsentListItem {
  doctor_id: string;
  doctor_name: string;
  specific_history_access: boolean;
  status: 'active' | 'revoked' | 'inactive' | string;
  granted_at?: string | null;
  revoked_at?: string | null;
  expires_at?: string | null;
}

export interface DoctorDirectoryItem {
  profile_id: string;
  full_name: string;
  role: 'doctor';
}

export interface PatientProfileResponse {
  patient_id: string;
  profile_id: string;
  full_name: string;
  cnic?: string | null;
  cnic_last4: string | null;
  blood_group: string | null;
  date_of_birth: string | null;
  emergency_contact: {
    name: string | null;
    relation: string | null;
    phone: string | null;
  } | null;
  specific_history_visible?: boolean;
}

export interface EmergencyTokenCreate {
  expires_in_minutes?: number;
}

export interface EmergencyTokenResponse {
  token_id: string;
  emergency_token: string;
  expires_at: string;
  expires_in_minutes: number;
  use_once: boolean;
}

export interface EmergencyAccessResponse {
  status: string;
  patient: {
    patient_id: string;
    full_name: string;
    blood_group: string | null;
    date_of_birth: string | null;
  };
  active_allergies: Array<{
    allergen: string;
    reaction: string | null;
    severity: string;
  }>;
  recent_vital_readings: Array<{
    reading_type: string;
    value: number | string;
    unit: string;
    recorded_at: string;
  }>;
  critical_allergies?: Array<{
    allergen: string;
    reaction: string | null;
    severity: string;
  }>;
  critical_conditions?: string[];
  emergency_contact?: {
    name: string | null;
    relation: string | null;
    phone: string | null;
  } | null;
  access_scope: string;
  specific_history_included?: boolean;
  token_consumed: boolean;
}

export interface SafetyEvaluateResponse {
  status: string;
  data_source: string;
  saved_to_database: boolean;
  demonstration_rules: boolean;
  clinically_validated: boolean;
  ruleset_version: string;
  alerts: Array<{
    rule_id: string;
    rule_version: string;
    severity: string;
    urgency: string;
    title: string;
    explanation: string;
    evidence: Record<string, unknown>;
    source_record_ids: string[];
  }>;
  records_reviewed: number;
  disclaimer: string;
  clinician_review_required: boolean;
}

export interface PasswordResetResponse {
  status: string;
  message: string;
}

export interface LogoutResponse {
  status: string;
  revoked: boolean;
  message: string;
  user_id?: string;
}

export interface ExtractedLabResult {
  test_name: string;
  result: string;
  unit: string | null;
  reference_range: string | null;
  reported_flag: string | null;
  source_text?: string;
}

export interface ExtractedMedication {
  name: string;
  strength: string | null;
  dosage: string | null;
  route: string | null;
  frequency: string | null;
  duration: string | null;
}

export interface MedicalReportExtraction {
  document_type: 'lab_report' | 'prescription' | 'discharge_summary' | 'medical_certificate' | 'other' | 'unknown';
  full_text?: string;
  patient_name: string | null;
  report_date: string | null;
  facility_name: string | null;
  lab_results: ExtractedLabResult[];
  medications: ExtractedMedication[];
  other_fields?: Array<{ field_name: string; value: string; source_text?: string }>;
  uncertain_items: string[];
}

export interface ExtractReportResponse {
  status: string;
  draft_saved_to_database: boolean;
  medical_record_saved: boolean;
  review_required: boolean;
  draft_id: string;
  draft_expires_at: string;
  draft: {
    medical_record: Record<string, unknown>;
    lab_results: unknown[];
    medications_for_review: ExtractedMedication[];
    uncertain_items: string[];
    saved_to_database: boolean;
    review_required: boolean;
  };
}

export interface MedicalReportReview {
  draft_id: string;
  document_type: MedicalReportExtraction['document_type'];
  patient_name?: string | null;
  report_date?: string | null;
  facility_name?: string | null;
  history_layer?: 'general' | 'specific';
  lab_results: ExtractedLabResult[];
  medications: ExtractedMedication[];
  other_fields?: Array<Record<string, unknown>>;
  uncertain_items?: string[];
  patient_confirmed: true;
}

export interface ReviewReportResponse {
  status: string;
  persistence_enabled: boolean;
  synthetic_demo: boolean;
  message: string;
  data: {
    status?: string;
    synthetic_demo?: boolean;
    verification_status?: string;
    medical_record?: { id: string };
    lab_results?: unknown[];
  };
}

export interface SyntheticHistoryRecord {
  record_id: string;
  record_date?: string | null;
  record_type: 'medical_record' | 'lab_result' | 'vital_reading' | 'allergy' | 'prescription' | 'other';
  title: string;
  details: Record<string, unknown>;
}

export interface HistorySummaryResponse {
  status: string;
  data_source: string;
  saved_to_database: boolean;
  summary: {
    overall_summary: string;
    timeline: Array<{ event_date: string | null; summary: string; source_record_ids: string[] }>;
    documented_facts: string[];
    missing_or_unclear_information: string[];
    source_record_ids: string[];
  };
}

export interface SyntheticLabObservation {
  record_id: string;
  test_name: string;
  numeric_value?: number | null;
  unit?: string | null;
  reference_low?: number | null;
  reference_high?: number | null;
  reported_flag?: string | null;
  source_text?: string;
}

export interface DetectAlertsResponse {
  status: string;
  data_source: string;
  saved_to_database: boolean;
  data: {
    alerts: Array<{
      record_id: string;
      test_name: string;
      indicator_type: 'reported_abnormal_flag' | 'below_supplied_reference_range' | 'above_supplied_reference_range';
      description: string;
      value: number | null;
      unit: string | null;
      source_text: string;
    }>;
    records_reviewed: number;
    records_without_alert: number;
    disclaimer: string;
  };
}

export interface AssistantResponse {
  status: string;
  data_source: string;
  saved_to_database: boolean;
  data: {
    answer: string;
    used_record_ids: string[];
    evidence: Array<{ source_record_id: string; relevant_information: string }>;
    response_status: string;
    disclaimer: string;
  };
}

export interface StoredBackendSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresAt: number;
  remember: boolean;
  user: BackendUser;
}
