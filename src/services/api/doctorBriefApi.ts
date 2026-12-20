import { apiRequest } from './apiClient';
import type { HistorySummaryResponse, SyntheticHistoryRecord } from './types';

export function summarizeHistory(records: SyntheticHistoryRecord[]) {
  return apiRequest<HistorySummaryResponse>('/api/ai/summarize-history', {
    method: 'POST',
    body: { records },
  });
}

export function summarizeDoctorChart(patientId: string) {
  return apiRequest<HistorySummaryResponse>(`/api/ai/patients/${patientId}/brief`, {
    method: 'POST',
  });
}

export function summarizeMyChart() {
  return apiRequest<HistorySummaryResponse>('/api/ai/me/brief', {
    method: 'POST',
  });
}
