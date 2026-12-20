import { appConfig } from 'src/config/env';

export function ModeBanner() {
  const backend = appConfig.dataMode === 'backend';
  return (
    <div
      className={`rounded-lg border px-3 py-2 text-xs font-medium ${
        backend
          ? 'border-primary/30 bg-primary/10 text-primary'
          : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100'
      }`}
      role="status"
    >
      {backend
        ? `Backend mode · API ${appConfig.apiBaseUrl} · mock data stays off after a real request fails`
        : 'Demo mode · browser mock data · switch VITE_DATA_MODE=backend to use FastAPI'}
    </div>
  );
}
