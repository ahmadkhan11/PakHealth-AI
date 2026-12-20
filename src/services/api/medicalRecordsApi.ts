import { apiRequest } from './apiClient';
import type {
  AllergyCreate,
  BackendAllergy,
  BackendLabResult,
  BackendMedicalRecord,
  BackendPrescription,
  BackendVital,
  MedicalRecordCreate,
} from './types';

export function listMyMedicalRecords() {
  return apiRequest<BackendMedicalRecord[]>('/api/medical-records/me');
}

export function listPatientMedicalRecords(patientId: string) {
  return apiRequest<BackendMedicalRecord[]>(`/api/medical-records/patients/${patientId}`);
}

export function listPendingPatientMedicalRecords(patientId: string) {
  return apiRequest<BackendMedicalRecord[]>(`/api/medical-records/patients/${patientId}/pending`);
}

export function listDoctorPendingRecords() {
  return apiRequest<BackendMedicalRecord[]>('/api/doctors/pending-records');
}

export function getMedicalRecord(recordId: string) {
  return apiRequest<BackendMedicalRecord>(`/api/medical-records/${recordId}`);
}

export function createMyMedicalRecord(payload: MedicalRecordCreate) {
  return apiRequest<BackendMedicalRecord>('/api/medical-records/me', {
    method: 'POST',
    body: payload,
  });
}

export function createPatientMedicalRecord(patientId: string, payload: MedicalRecordCreate) {
  return apiRequest<BackendMedicalRecord>(`/api/medical-records/patients/${patientId}`, {
    method: 'POST',
    body: payload,
  });
}

export function verifyMedicalRecord(recordId: string) {
  return apiRequest<BackendMedicalRecord>(`/api/medical-records/${recordId}/verify`, {
    method: 'POST',
  });
}

export function rejectMedicalRecord(recordId: string, reason?: string) {
  return apiRequest<BackendMedicalRecord>(`/api/medical-records/${recordId}/reject`, {
    method: 'POST',
    body: { reason: reason ?? null },
  });
}

export function listMyAllergies() {
  return apiRequest<BackendAllergy[]>('/api/allergies/me');
}

export function listPatientAllergies(patientId: string) {
  return apiRequest<BackendAllergy[]>(`/api/allergies/patients/${patientId}`);
}

export function createMyAllergy(payload: AllergyCreate) {
  return apiRequest<BackendAllergy>('/api/allergies/me', {
    method: 'POST',
    body: payload,
  });
}

export function listMyLabResults() {
  return apiRequest<BackendLabResult[]>('/api/lab-results/me');
}

export function listPatientLabResults(patientId: string) {
  return apiRequest<BackendLabResult[]>(`/api/lab-results/patients/${patientId}`);
}

export function listMyVitals() {
  return apiRequest<BackendVital[]>('/api/vitals/me');
}

export function listPatientVitals(patientId: string) {
  return apiRequest<BackendVital[]>(`/api/vitals/patients/${patientId}`);
}

export function listMyPrescriptions() {
  return apiRequest<BackendPrescription[]>('/api/prescriptions/me');
}

export function listPatientPrescriptions(patientId: string) {
  return apiRequest<BackendPrescription[]>(`/api/prescriptions/patients/${patientId}`);
}
