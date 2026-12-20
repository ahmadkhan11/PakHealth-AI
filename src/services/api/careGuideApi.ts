import { apiRequest } from './apiClient';

export interface CareGuide {
  conditions: string[];
  recovery_notes: string[];
  exercise_plan: string[];
  medicine_considerations: string[];
  questions_for_clinician: string[];
  disclaimer: string;
}

export interface CareGuideResponse {
  status: string;
  data_source: string;
  saved_to_database: boolean;
  data: CareGuide;
}

export function getMyCareGuide() {
  return apiRequest<CareGuideResponse>('/api/ai/me/care-guide', {
    method: 'POST',
  });
}

export function getDoctorCareGuide(patientId: string) {
  return apiRequest<CareGuideResponse>(`/api/ai/patients/${patientId}/care-guide`, {
    method: 'POST',
  });
}
