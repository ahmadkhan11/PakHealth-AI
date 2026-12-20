import { apiRequest } from './apiClient';
import type { EmergencyAccessResponse, EmergencyTokenCreate, EmergencyTokenResponse } from './types';

export function createEmergencyToken(payload: EmergencyTokenCreate = {}) {
  return apiRequest<EmergencyTokenResponse>('/api/emergency/me/tokens', {
    method: 'POST',
    body: payload,
  });
}

export function revokeEmergencyToken(tokenId: string) {
  return apiRequest<{ status: string; token_id: string }>(`/api/emergency/me/tokens/${tokenId}`, {
    method: 'DELETE',
  });
}

export function consumeEmergencyToken(token: string) {
  return apiRequest<EmergencyAccessResponse>('/api/emergency/access', {
    method: 'POST',
    body: { token },
  });
}
