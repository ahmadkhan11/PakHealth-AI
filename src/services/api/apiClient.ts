import { appConfig } from 'src/config/env';
import {
  accessTokenExpired,
  clearBackendSession,
  getAccessToken,
  getRefreshToken,
  readBackendSession,
  writeBackendSession,
} from './tokenStore';
import type { LoginResponse } from './types';

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

export function apiBaseUrl() {
  return appConfig.apiBaseUrl.replace(/\/+$/, '').replace(/\/api$/i, '');
}

function detailMessage(detail: unknown, fallback: string) {
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'msg' in item) {
          const loc = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.map(String)
            : [];
          const field = loc[loc.length - 1];
          const type = String((item as { type?: unknown }).type ?? '');
          if (field === 'password' && (type === 'too_short' || type === 'string_too_short')) {
            return 'Password must be at least 10 characters.';
          }
          return String((item as { msg: unknown }).msg);
        }
        return '';
      })
      .filter(Boolean);
    if (parts.length) return parts.join(' ');
  }
  if (detail && typeof detail === 'object' && 'message' in detail) {
    return String((detail as { message: unknown }).message);
  }
  return fallback;
}

async function parseBody(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  const stored = readBackendSession();
  if (!refreshToken || !stored) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${apiBaseUrl()}/api/auth/refresh`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!response.ok) return false;
        const auth = await response.json() as LoginResponse;
        writeBackendSession({
          accessToken: auth.access_token,
          refreshToken: auth.refresh_token,
          tokenType: auth.token_type,
          expiresAt: Date.now() + Math.max(auth.expires_in - 30, 30) * 1000,
          remember: stored.remember,
          user: auth.user,
        });
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  signal?: AbortSignal;
  skipRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (options.auth !== false && !options.skipRefresh && accessTokenExpired()) {
    await refreshAccessToken();
  }

  const headers = new Headers({ Accept: 'application/json' });
  const token = getAccessToken();
  if (options.auth !== false && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      method: options.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      signal: options.signal,
    });
  } catch {
    throw new ApiError('The backend could not be reached. Check that FastAPI is running on the configured API base URL.', 0, null);
  }

  const payload = await parseBody(response);

  if (response.status === 401 && options.auth !== false && !options.skipRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipRefresh: true });
    }
    clearBackendSession();
    unauthorizedHandler?.();
    throw new ApiError(
      detailMessage(
        payload && typeof payload === 'object' && 'detail' in payload
          ? (payload as { detail: unknown }).detail
          : payload,
        'Your session is invalid or has expired. Sign in again.',
      ),
      401,
      payload,
    );
  }

  if (response.status === 401) {
    clearBackendSession();
    unauthorizedHandler?.();
    throw new ApiError(
      detailMessage(
        payload && typeof payload === 'object' && 'detail' in payload
          ? (payload as { detail: unknown }).detail
          : payload,
        'Your session is invalid or has expired. Sign in again.',
      ),
      401,
      payload,
    );
  }

  if (!response.ok) {
    const detail = payload && typeof payload === 'object' && 'detail' in payload
      ? (payload as { detail: unknown }).detail
      : payload;
    throw new ApiError(
      detailMessage(detail, `Request failed with status ${response.status}.`),
      response.status,
      detail,
    );
  }

  return payload as T;
}

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
