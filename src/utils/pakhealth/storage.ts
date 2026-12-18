import type { PakState } from 'src/types/pakhealth';

export const STORAGE_KEY = 'pakhealth.demo.v1';
export const TAB_SESSION_KEY = 'pakhealth.tab-session';

export function readState(): PakState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PakState;
  } catch {
    return null;
  }
}

export function writeState(value: PakState) {
  const persistable: PakState = value.settings.rememberSession
    ? value
    : { ...value, session: null };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    const slim: PakState = {
      ...persistable,
      drafts: persistable.drafts.map((draft) => ({ ...draft, dataUrl: null })),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      /* Demonstration storage can fill the browser quota. The in-memory session still works. */
    }
  }

  if (!value.settings.rememberSession && value.session) {
    sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(value.session));
  } else {
    sessionStorage.removeItem(TAB_SESSION_KEY);
  }
}

export function clearStoredState() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(TAB_SESSION_KEY);
}
