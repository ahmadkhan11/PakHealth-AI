function flag(value: string | undefined, fallback: boolean) {
  if (value === undefined || value.trim() === '') return fallback;
  return value === 'true';
}

/**
 * Central frontend configuration.
 * Replace mock services later without reading env vars inside UI components.
 * Do not put secrets or API keys here.
 */
export const appConfig = {
  name: import.meta.env.VITE_APP_NAME || 'PakHealth AI',
  env: import.meta.env.VITE_APP_ENV || 'development',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
  aiServiceUrl: import.meta.env.VITE_AI_SERVICE_URL || '',
  enableMockData: flag(import.meta.env.VITE_ENABLE_MOCK_DATA, true),
  enableDemoAuth: flag(import.meta.env.VITE_ENABLE_DEMO_AUTH, true),
  enableAiSimulation: flag(import.meta.env.VITE_ENABLE_AI_SIMULATION, true),
  enableEmergencyDemo: flag(import.meta.env.VITE_ENABLE_EMERGENCY_DEMO, true),
  enableAudio: flag(import.meta.env.VITE_ENABLE_AUDIO, false),
  enablePdfExport: flag(import.meta.env.VITE_ENABLE_PDF_EXPORT, false),
  tagline: 'Your Health. Your History. Your Future.',
} as const;

export type AppConfig = typeof appConfig;
