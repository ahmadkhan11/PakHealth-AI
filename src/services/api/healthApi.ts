import { apiRequest } from './apiClient';

export function getHealth() {
  return apiRequest<{ status: string; service: string }>('/health', { auth: false });
}

export function getDatabaseHealth() {
  return apiRequest<{ status: string; database: string }>('/health/database', { auth: false });
}
