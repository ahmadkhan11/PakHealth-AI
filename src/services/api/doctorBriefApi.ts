import { apiRequest } from './apiClient';
import type { HistorySummaryResponse, SyntheticHistoryRecord } from './types';

export function summarizeHistory(records: SyntheticHistoryRecord[]) {
  return apiRequest<HistorySummaryResponse>('/api/ai/summarize-history', {
    method: 'POST',
    body: { records },
  });
}
