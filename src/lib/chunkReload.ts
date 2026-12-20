const CHUNK_RELOAD_KEY = 'pakhealth-chunk-reload';
const RELOAD_COOLDOWN_MS = 15_000;

export function markChunkReload() {
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
}

export function hasRecentChunkReload() {
  const stamped = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '');
  return Number.isFinite(stamped) && Date.now() - stamped < RELOAD_COOLDOWN_MS;
}

export function clearChunkReloadFlag() {
  sessionStorage.removeItem(CHUNK_RELOAD_KEY);
}
