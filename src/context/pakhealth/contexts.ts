import { createContext } from 'react';
import type {
  Activity,
  AppNotification,
  Brief,
  EmergencyContact,
  MedicalRecord,
  PakState,
  Patient,
  PendingAuth,
  RecordInput,
  Role,
  SafetyAlert,
  ScanDraft,
  ScenarioId,
  Session,
  Settings,
} from 'src/types/pakhealth';
import type { AuthFailure, AuthSuccess } from 'src/services/pakhealth/mockAuthService';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  phone: string;
  city: string;
  cnic?: string;
  bloodGroup?: string;
  dateOfBirth?: string;
}

export interface Result<T> {
  ok: true;
  data: T;
}

export interface Failure {
  ok: false;
  message: string;
}

export interface AuthContextValue {
  session: Session | null;
  busy: boolean;
  pendingAuth: PendingAuth | null;
  settings: Settings;
  login: (email: string, password: string, remember: boolean) => Promise<AuthSuccess | AuthFailure>;
  logout: () => void;
  switchRole: (role: Role) => void;
  register: (input: RegisterInput) => Promise<Result<null> | Failure>;
  requestPasswordOtp: (email: string) => Promise<Result<null> | Failure>;
  verifyOtp: (code: string) => Promise<Result<{ purpose: 'register' | 'reset' }> | Failure>;
  resetPassword: (password: string) => Promise<Result<null> | Failure>;
  updateProfile: (patch: { name: string; phone: string; city: string }) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetDemo: () => void;
}

export interface PatientContextValue {
  patients: Patient[];
  selectedPatientId: string;
  selectedPatient: Patient | null;
  activePatient: Patient | null;
  selectPatient: (id: string) => void;
  updateEmergencyContact: (patientId: string, contact: EmergencyContact) => void;
  updatePatientBasics: (patientId: string, patch: { bloodGroup: string; phone: string; city: string }) => void;
}

export interface MedicalContextValue {
  records: MedicalRecord[];
  drafts: ScanDraft[];
  alerts: SafetyAlert[];
  activities: Activity[];
  briefs: PakState['briefs'];
  lastLookupCnic: string | null;
  recordsFor: (patientId: string) => MedicalRecord[];
  addRecord: (input: RecordInput) => Promise<Result<{ alerts: SafetyAlert[] }> | Failure>;
  updateRecord: (id: string, patch: Partial<MedicalRecord>) => void;
  verifyRecord: (id: string) => Promise<Result<{ alerts: SafetyAlert[] }> | Failure>;
  rejectRecord: (id: string, reason?: string) => Promise<Result<null> | Failure>;
  uploadDraft: (input: { patientId: string; docType: ScanDraft['docType']; file: File }) => Promise<Result<ScanDraft> | Failure>;
  updateDraft: (id: string, patch: Partial<ScanDraft>) => void;
  verifyDraft: (id: string, edits: Partial<ScanDraft>) => Promise<Result<{ alerts: SafetyAlert[] }> | Failure>;
  confirmDraft: (id: string, edits: Partial<ScanDraft>) => Promise<Result<{ recordId?: string }> | Failure>;
  reviewAlert: (id: string) => void;
  runScenario: (scenario: ScenarioId) => Promise<Result<{ alerts: SafetyAlert[]; patientId: string }> | Failure>;
  generateBrief: (patientId: string) => Promise<Result<Brief> | Failure>;
  runBackendAlerts: () => Promise<Result<{ alerts: SafetyAlert[] }> | Failure>;
  explainWithAssistant: (question: string) => Promise<Result<string> | Failure>;
  loadDoctorPatient: (patientId: string) => Promise<Result<null> | Failure>;
  issueEmergencyToken: () => Promise<Result<{ token: string; tokenId: string; expiresAt: string }> | Failure>;
  consumeEmergencyToken: (token: string) => Promise<Result<import('src/services/pakhealth/mockEmergencyService').EmergencyCardData> | Failure>;
  setLastLookup: (cnic: string | null) => void;
}

export interface AccessContextValue {
  access: Record<string, boolean>;
  setSpecificAccess: (patientId: string, allowed: boolean) => void;
  grantDoctorConsent: (doctorProfileId: string) => Promise<Result<null> | Failure>;
  revokeDoctorConsent: (doctorProfileId: string) => Promise<Result<null> | Failure>;
  canViewSpecific: (patientId: string) => boolean;
}

export interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
export const PatientContext = createContext<PatientContextValue | null>(null);
export const MedicalContext = createContext<MedicalContextValue | null>(null);
export const AccessContext = createContext<AccessContextValue | null>(null);
export const NotificationContext = createContext<NotificationContextValue | null>(null);
