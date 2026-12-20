import { apiRequest } from './apiClient';
import type {
  ConsentListItem,
  ConsentResponse,
  DoctorDirectoryItem,
  PatientProfileResponse,
  PatientRegistrationRequest,
  PatientRegistrationResponse,
  PatientTimelineResponse,
} from './types';

export function registerPatient(payload: PatientRegistrationRequest) {
  return apiRequest<PatientRegistrationResponse>('/api/patients/register', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

export function getMyTimeline() {
  return apiRequest<PatientTimelineResponse>('/api/patients/me/timeline');
}

export function getMyProfile() {
  return apiRequest<PatientProfileResponse>('/api/patients/me/profile');
}

export interface PatientCnicLookupResponse {
  patient_id: string;
  full_name: string;
  cnic_last4: string | null;
  blood_group: string | null;
  date_of_birth: string | null;
  specific_history_visible: boolean;
}

export function lookupPatientByCnic(cnic: string) {
  return apiRequest<PatientCnicLookupResponse>('/api/doctors/patients/lookup', {
    method: 'POST',
    body: { cnic },
  });
}

export function getDoctorPatientProfile(patientId: string) {
  return apiRequest<PatientProfileResponse>(`/api/doctors/patients/${patientId}/profile`);
}

export function getDoctorTimeline(patientId: string) {
  return apiRequest<PatientTimelineResponse>(`/api/doctors/patients/${patientId}/timeline`);
}

export function listDoctorDirectory() {
  return apiRequest<DoctorDirectoryItem[]>('/api/doctors/directory');
}

export function listMyConsents() {
  return apiRequest<ConsentListItem[]>('/api/patients/me/consents');
}

export function grantConsent(doctorProfileId: string) {
  return apiRequest<ConsentResponse>(`/api/patients/me/consents/${doctorProfileId}`, {
    method: 'POST',
  });
}

export function revokeConsent(doctorProfileId: string) {
  return apiRequest<ConsentResponse>(`/api/patients/me/consents/${doctorProfileId}`, {
    method: 'DELETE',
  });
}
