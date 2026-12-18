import { appConfig } from 'src/config/env';
import type { Patient } from 'src/types/pakhealth';
import { normalizeCnic } from 'src/utils/pakhealth/format';
import { withMock } from './delay';

export interface EmergencyCardData {
  name: string;
  bloodGroup: string;
  severeAllergies: string[];
  cardiac: string[];
  dialysis: string | null;
  emergencyContact: Patient['emergencyContact'];
}

export function toEmergencyCard(patient: Patient): EmergencyCardData {
  return {
    name: patient.name,
    bloodGroup: patient.bloodGroup,
    severeAllergies: patient.allergies.filter((item) => item.severity === 'severe').map((item) => item.name),
    cardiac: patient.cardiacActive,
    dialysis: patient.dialysisActive,
    emergencyContact: patient.emergencyContact,
  };
}

export function emergencyPayload(cnic: string) {
  return `pakhealth-demo:${cnic}`;
}

export function cnicFromPayload(value: string) {
  const trimmed = value.trim();
  const marker = 'pakhealth-demo:';
  if (trimmed.toLowerCase().startsWith(marker)) {
    return normalizeCnic(trimmed.slice(marker.length));
  }
  return normalizeCnic(trimmed);
}

export async function lookupEmergencyPatient(cnic: string, patients: Patient[]) {
  return withMock(() => {
    if (!appConfig.enableEmergencyDemo) {
      return { ok: false as const, message: 'Emergency demonstration mode is turned off.' };
    }
    const key = normalizeCnic(cnic);
    const patient = patients.find((item) => item.cnic === key);
    if (!patient) {
      return {
        ok: false as const,
        message: 'No demonstration record matches this CNIC. Try 35202-1234567-1.',
      };
    }
    return { ok: true as const, patient, card: toEmergencyCard(patient) };
  });
}
