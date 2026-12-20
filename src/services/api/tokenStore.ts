import type { StoredBackendSession } from './types';

const SESSION_KEY = 'pakhealth.backend.session';

function readRaw(): StoredBackendSession | null {
  try {
    const local = localStorage.getItem(SESSION_KEY);
    const session = sessionStorage.getItem(SESSION_KEY);
    const raw = local || session;
    if (!raw) return null;
    return JSON.parse(raw) as StoredBackendSession;
  } catch {
    return null;
  }
}

export function readBackendSession(): StoredBackendSession | null {
  const stored = readRaw();
  if (!stored?.accessToken) return null;
  const accessExpired = Boolean(stored.expiresAt && stored.expiresAt <= Date.now());
  if (accessExpired && !stored.refreshToken) {
    clearBackendSession();
    return null;
  }
  return stored;
}

export function writeBackendSession(session: StoredBackendSession) {
  const raw = JSON.stringify(session);
  sessionStorage.setItem(SESSION_KEY, raw);
  if (session.remember) {
    localStorage.setItem(SESSION_KEY, raw);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function clearBackendSession() {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}

export function getAccessToken() {
  return readBackendSession()?.accessToken ?? null;
}

export function getRefreshToken() {
  return readBackendSession()?.refreshToken ?? null;
}

export function accessTokenExpired() {
  const stored = readBackendSession();
  return Boolean(stored?.expiresAt && stored.expiresAt <= Date.now());
}
