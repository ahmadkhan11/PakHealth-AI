import { apiRequest } from './apiClient';
import type { AssistantResponse, SyntheticHistoryRecord } from './types';

export function askAssistant(question: string, records: SyntheticHistoryRecord[]) {
  return apiRequest<AssistantResponse>('/api/ai/assistant', {
    method: 'POST',
    body: { question, records },
  });
}
