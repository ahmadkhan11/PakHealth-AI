import { apiRequest } from './apiClient';
import type {
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  MeResponse,
  PasswordResetResponse,
} from './types';

export function login(payload: LoginRequest) {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

export function refreshSession(refreshToken: string) {
  return apiRequest<LoginResponse>('/api/auth/refresh', {
    method: 'POST',
    body: { refresh_token: refreshToken },
    auth: false,
    skipRefresh: true,
  });
}

export function logout() {
  return apiRequest<LogoutResponse>('/api/auth/logout', {
    method: 'POST',
  });
}

export function requestPasswordReset(email: string) {
  return apiRequest<PasswordResetResponse>('/api/auth/password-reset', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

export function getCurrentUser() {
  return apiRequest<MeResponse>('/api/auth/me');
}
