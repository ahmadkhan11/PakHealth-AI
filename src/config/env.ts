function flag(value: string | undefined, fallback: boolean) {
  if (value === undefined || value.trim() === '') return fallback;
  return value === 'true';
}

function dataMode(value: string | undefined): 'demo' | 'backend' {
  return value === 'backend' ? 'backend' : 'demo';
}

function normalizeApiBaseUrl(value: string | undefined) {
  const raw = (value || 'http://127.0.0.1:8000').trim().replace(/\/+$/, '');
  return raw.replace(/\/api$/i, '');
}

const mode = dataMode(import.meta.env.VITE_DATA_MODE);

/**
 * Central frontend configuration.
 * Do not put secrets or API keys here.
 */
export const appConfig = {
  name: import.meta.env.VITE_APP_NAME || 'PakHealth AI',
  env: import.meta.env.VITE_APP_ENV || 'development',
  dataMode: mode,
  apiBaseUrl: normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  aiServiceUrl: import.meta.env.VITE_AI_SERVICE_URL || '',
  enableMockData: mode === 'demo' && flag(import.meta.env.VITE_ENABLE_MOCK_DATA, true),
  enableDemoAuth: mode === 'demo' && flag(import.meta.env.VITE_ENABLE_DEMO_AUTH, true),
  enableAiSimulation: mode === 'demo' && flag(import.meta.env.VITE_ENABLE_AI_SIMULATION, true),
  enableEmergencyDemo: mode === 'demo' && flag(import.meta.env.VITE_ENABLE_EMERGENCY_DEMO, true),
  enableAudio: flag(import.meta.env.VITE_ENABLE_AUDIO, false),
  enablePdfExport: flag(import.meta.env.VITE_ENABLE_PDF_EXPORT, false),
  tagline: 'Your Health. Your History. Your Future.',
} as const;

export function isBackendMode() {
  return appConfig.dataMode === 'backend';
}

export type AppConfig = typeof appConfig;
