import { apiRequest } from './apiClient';
import type { DetectAlertsResponse, SafetyEvaluateResponse, SyntheticLabObservation } from './types';

export function detectAlerts(observations: SyntheticLabObservation[]) {
  return apiRequest<DetectAlertsResponse>('/api/ai/detect-alerts', {
    method: 'POST',
    body: { observations },
  });
}

export function evaluateMySafety() {
  return apiRequest<SafetyEvaluateResponse>('/api/safety/me/evaluate', {
    method: 'POST',
  });
}

export function evaluatePatientSafety(patientId: string) {
  return apiRequest<SafetyEvaluateResponse>(`/api/safety/patients/${patientId}/evaluate`, {
    method: 'POST',
  });
}
