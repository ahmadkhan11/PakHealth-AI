import { appConfig } from 'src/config/env';

export function ModeBanner() {
  if (appConfig.dataMode === 'backend') return null;
  return (
    <div
      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
      role="status"
    >
      Demo mode · browser mock data · switch VITE_DATA_MODE=backend to use FastAPI
    </div>
  );
}
