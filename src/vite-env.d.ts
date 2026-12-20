/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_ENV: string;
  readonly VITE_API_BASE_URL: string;
  readonly VITE_DATA_MODE: string;
  readonly VITE_AI_SERVICE_URL: string;
  readonly VITE_ENABLE_MOCK_DATA: string;
  readonly VITE_ENABLE_DEMO_AUTH: string;
  readonly VITE_ENABLE_AI_SIMULATION: string;
  readonly VITE_ENABLE_EMERGENCY_DEMO: string;
  readonly VITE_ENABLE_AUDIO: string;
  readonly VITE_ENABLE_PDF_EXPORT: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
