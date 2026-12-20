import { appConfig } from 'src/config/env';
import { DEMO_ACCOUNTS, DEMO_OTP } from 'src/data/pakhealth/accounts';
import { SEED_ACTIVITIES, SEED_ALERTS, SEED_DRAFTS, SEED_NOTIFICATIONS } from 'src/data/pakhealth/clinical';
import { SEED_PATIENTS } from 'src/data/pakhealth/patients';
import { SEED_RECORDS } from 'src/data/pakhealth/records';
import type { PakState } from 'src/types/pakhealth';

export function createBackendState(): PakState {
  return {
    version: 1,
    session: null,
    users: [],
    passwordOverrides: {},
    pendingAuth: null,
    patients: [],
    selectedPatientId: '',
    records: [],
    alerts: [],
    drafts: [],
    access: {},
    notifications: [],
    activities: [],
    settings: {
      emailAlerts: true,
      smsAlerts: false,
      audioReadout: appConfig.enableAudio,
      pdfExport: appConfig.enablePdfExport,
      rememberSession: true,
    },
    briefs: {},
    lastLookupCnic: null,
  };
}

export function createSeedState(): PakState {
  return {
    version: 1,
    session: null,
    users: [],
    passwordOverrides: {},
    pendingAuth: null,
    patients: SEED_PATIENTS,
    selectedPatientId: 'p-ayesha',
    records: SEED_RECORDS,
    alerts: SEED_ALERTS,
    drafts: SEED_DRAFTS,
    access: {
      'p-ayesha': true,
      'p-hassan': true,
      'p-fatima': false,
    },
    notifications: SEED_NOTIFICATIONS,
    activities: SEED_ACTIVITIES,
    settings: {
      emailAlerts: true,
      smsAlerts: false,
      audioReadout: appConfig.enableAudio,
      pdfExport: appConfig.enablePdfExport,
      rememberSession: true,
    },
    briefs: {},
    lastLookupCnic: null,
  };
}

export function demoDirectory() {
  return DEMO_ACCOUNTS;
}

export { DEMO_OTP };
