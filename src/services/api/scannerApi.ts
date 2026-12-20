import { apiRequest } from './apiClient';
import type { ExtractReportResponse, MedicalReportReview, ReviewReportResponse } from './types';

export function extractReport(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<ExtractReportResponse>('/api/ai/extract-report', {
    method: 'POST',
    formData,
  });
}

export function reviewReport(payload: MedicalReportReview) {
  return apiRequest<ReviewReportResponse>('/api/ai/review-report', {
    method: 'POST',
    body: payload,
  });
}
