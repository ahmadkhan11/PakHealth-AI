export type Role = 'patient' | 'doctor' | 'paramedic';

export type RecordLayer = 'general' | 'specific';

export type RecordType =
  | 'blood-pressure'
  | 'blood-sugar'
  | 'seasonal-illness'
  | 'fever-flu'
  | 'outpatient-visit'
  | 'prescription'
  | 'lab-report'
  | 'cardiac'
  | 'kidney'
  | 'dialysis'
  | 'diabetes-complication'
  | 'oncology'
  | 'genetic-family';

export type VerificationStatus = 'verified' | 'pending' | 'rejected';

export type Severity = 'critical' | 'high' | 'moderate' | 'informational';

export type DocType = 'prescription' | 'lab-report' | 'medical-document';

export type ExplainTopic =
  | 'hba1c'
  | 'penicillin'
  | 'metformin'
  | 'dialysis'
  | 'hypertension'
  | 'kidney'
  | 'cardiac'
  | 'follow-up'
  | 'warning'
  | 'diagnosis'
  | 'lab'
  | 'medicine';

export interface Account {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  patientId?: string;
  phone: string;
  city: string;
  title?: string;
}

export interface Session {
  userId: string;
  name: string;
  email: string;
  role: Role;
  patientId?: string;
  phone: string;
  city: string;
  title?: string;
}

export interface PendingAuth {
  email: string;
  purpose: 'register' | 'reset';
  code: string;
  otpVerified: boolean;
  registration?: {
    name: string;
    email: string;
    password: string;
    role: Role;
    phone: string;
    city: string;
  };
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface Condition {
  id: string;
  name: string;
  since: string;
  status: 'active' | 'resolved' | 'monitoring';
  severity: Severity;
  layer: RecordLayer;
}

export interface Allergy {
  name: string;
  severity: 'severe' | 'moderate';
}

export interface Medication {
  name: string;
  dose: string;
  frequency: string;
}

export interface Patient {
  id: string;
  name: string;
  cnic: string;
  bloodGroup: string;
  age: number;
  gender: 'Female' | 'Male';
  dob: string;
  city: string;
  phone: string;
  emergencyContact: EmergencyContact;
  lastCheckup: string;
  allergies: Allergy[];
  conditions: Condition[];
  activeMedications: Medication[];
  emergencyId: string;
  cardiacActive: string[];
  dialysisActive: string | null;
  vitals: {
    bp: { date: string; systolic: number; diastolic: number }[];
    glucose: { date: string; fasting: number }[];
    hba1c: { date: string; value: number }[];
  };
}

export interface Attachment {
  name: string;
  kind: 'pdf' | 'image' | 'note';
}

export interface LabValue {
  name: string;
  result: string;
  unit: string;
  referenceRange: string;
  abnormal: boolean;
}

export interface MedicineLine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  layer: RecordLayer;
  type: RecordType;
  date: string;
  diagnosis: string;
  condition?: string;
  doctorName: string;
  facility: string;
  description: string;
  attachments: Attachment[];
  verificationStatus: VerificationStatus;
  medicines?: MedicineLine[];
  labs?: LabValue[];
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface SafetyAlert {
  id: string;
  patientId: string;
  severity: Severity;
  title: string;
  history: string;
  trigger: string;
  explanation: string;
  action: string;
  createdAt: string;
  status: 'open' | 'reviewed';
  ruleId: string;
}

export interface ScanDraft {
  id: string;
  patientId: string;
  docType: DocType;
  fileName: string;
  mime: string;
  dataUrl: string | null;
  confidence: number;
  status: 'extracted' | 'confirmed' | 'verified';
  simulated: boolean;
  backendDraftId?: string;
  draftExpiresAt?: string;
  documentType?: string;
  facilityName?: string;
  reportDate?: string;
  patientName?: string;
  medications?: MedicineLine[];
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  doctorName: string;
  diagnosis: string;
  labs: LabValue[];
  notes: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href?: string;
  tone: 'info' | 'success' | 'warning' | 'critical';
  patientId?: string;
  recordLayer?: 'general' | 'specific';
  scope?: 'clinical' | 'general';
}

export interface Activity {
  id: string;
  patientId: string;
  title: string;
  detail: string;
  at: string;
}

export interface Brief {
  patientId: string;
  overview: string;
  history: string;
  risks: string;
  bullets: [string, string, string];
  generatedAt: string;
  variant: number;
}

export interface Settings {
  emailAlerts: boolean;
  smsAlerts: boolean;
  audioReadout: boolean;
  pdfExport: boolean;
  rememberSession: boolean;
}

export interface ExplainContext {
  prev?: string;
  current?: string;
  medicine?: string;
  diagnosis?: string;
  warning?: string;
}

export type ScenarioId = 'allergy' | 'kidney' | 'hba1c' | 'interaction';

export interface RecordInput {
  patientId: string;
  type: RecordType;
  date: string;
  diagnosis: string;
  doctorName: string;
  facility: string;
  description: string;
  verificationStatus: VerificationStatus;
  medicines?: MedicineLine[];
  labs?: LabValue[];
  attachments?: Attachment[];
}

export interface PakState {
  version: 1;
  session: Session | null;
  users: Account[];
  passwordOverrides: Record<string, string>;
  pendingAuth: PendingAuth | null;
  patients: Patient[];
  selectedPatientId: string;
  records: MedicalRecord[];
  alerts: SafetyAlert[];
  drafts: ScanDraft[];
  access: Record<string, boolean>;
  notifications: AppNotification[];
  activities: Activity[];
  settings: Settings;
  briefs: Record<string, Brief>;
  lastLookupCnic: string | null;
}
