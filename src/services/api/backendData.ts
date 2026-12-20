import type { Patient, Role } from 'src/types/pakhealth';
import {
  applyLabs,
  applyPrescriptions,
  applyVitals,
  conditionsFromRecords,
  emptyPatient,
  mapAllergy,
  mapMedicalRecord,
} from './adapters';
import {
  listDoctorPendingRecords,
  listMyAllergies,
  listMyLabResults,
  listMyMedicalRecords,
  listMyPrescriptions,
  listMyVitals,
  listPatientAllergies,
  listPatientLabResults,
  listPatientMedicalRecords,
  listPatientPrescriptions,
  listPatientVitals,
  listPendingPatientMedicalRecords,
} from './medicalRecordsApi';
import { getDoctorPatientProfile, getDoctorTimeline, getMyProfile, getMyTimeline } from './patientApi';
import type { BackendAllergy, BackendLabResult, BackendMedicalRecord, PatientProfileResponse } from './types';

export interface LoadedChart {
  patient: Patient;
  records: ReturnType<typeof mapMedicalRecord>[];
  labs: BackendLabResult[];
  allergies: BackendAllergy[];
  specificHistoryVisible: boolean;
}

function ageFromDob(dob: string | null | undefined) {
  if (!dob) return 0;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const month = now.getMonth() - born.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < born.getDate())) age -= 1;
  return Math.max(age, 0);
}

function applyProfile(patient: Patient, profile: PatientProfileResponse | null): Patient {
  if (!profile) return patient;
  return {
    ...patient,
    name: profile.full_name || patient.name,
    cnic: profile.cnic || (profile.cnic_last4 ? `****${profile.cnic_last4}` : ''),
    bloodGroup: profile.blood_group ?? '',
    dob: profile.date_of_birth ?? '',
    age: ageFromDob(profile.date_of_birth),
    emergencyContact: {
      name: profile.emergency_contact?.name ?? '',
      relation: profile.emergency_contact?.relation ?? '',
      phone: profile.emergency_contact?.phone ?? '',
    },
  };
}

function mergeRecords(verified: BackendMedicalRecord[], pending: BackendMedicalRecord[]) {
  const seen = new Set(verified.map((item) => item.id));
  return [...pending.filter((item) => !seen.has(item.id)), ...verified];
}

export async function loadPatientChart(profileName: string): Promise<LoadedChart> {
  const [timeline, records, allergies, labs, vitals, prescriptions, profile] = await Promise.all([
    getMyTimeline(),
    listMyMedicalRecords(),
    listMyAllergies(),
    listMyLabResults(),
    listMyVitals(),
    listMyPrescriptions(),
    getMyProfile().catch(() => null),
  ]);

  let patient = emptyPatient({
    id: timeline.patient_id,
    name: profileName,
    allergies: allergies.filter((item) => item.is_active).map(mapAllergy),
  });
  patient = applyProfile(patient, profile);
  patient = applyVitals(patient, vitals);
  patient = applyLabs(patient, labs);
  patient = applyPrescriptions(patient, prescriptions);
  const mappedRecords = records.map((item) => mapMedicalRecord(item, labs));
  patient = {
    ...patient,
    conditions: conditionsFromRecords(mappedRecords),
    lastCheckup: mappedRecords[0]?.date ?? patient.lastCheckup,
  };

  return {
    patient,
    records: mappedRecords,
    labs,
    allergies,
    specificHistoryVisible: true,
  };
}

export async function loadDoctorChart(patientId: string): Promise<LoadedChart> {
  const timeline = await getDoctorTimeline(patientId);
  const [records, pending, profile] = await Promise.all([
    listPatientMedicalRecords(patientId),
    listPendingPatientMedicalRecords(patientId),
    getDoctorPatientProfile(patientId).catch(() => null),
  ]);
  let allergies: BackendAllergy[] = [];
  let labs: BackendLabResult[] = [];
  let vitals: Awaited<ReturnType<typeof listPatientVitals>> = [];
  let prescriptions: Awaited<ReturnType<typeof listPatientPrescriptions>> = [];

  if (timeline.specific_history_visible) {
    [allergies, labs, vitals, prescriptions] = await Promise.all([
      listPatientAllergies(patientId),
      listPatientLabResults(patientId),
      listPatientVitals(patientId),
      listPatientPrescriptions(patientId),
    ]);
  }

  let patient = emptyPatient({
    id: timeline.patient_id,
    name: profile?.full_name || `Patient ${timeline.patient_id.slice(0, 8)}`,
    allergies: allergies.filter((item) => item.is_active).map(mapAllergy),
  });
  patient = applyProfile(patient, profile);
  patient = applyVitals(patient, vitals);
  patient = applyLabs(patient, labs);
  patient = applyPrescriptions(patient, prescriptions);
  const mappedRecords = mergeRecords(records, pending).map((item) => mapMedicalRecord(item, labs));
  patient = {
    ...patient,
    conditions: conditionsFromRecords(mappedRecords),
    lastCheckup: mappedRecords.find((item) => item.verificationStatus === 'verified')?.date ?? patient.lastCheckup,
  };

  return {
    patient,
    records: mappedRecords,
    labs,
    allergies,
    specificHistoryVisible: timeline.specific_history_visible,
  };
}

export async function loadDoctorPendingQueue() {
  const pending = await listDoctorPendingRecords();
  return pending.map((item) => mapMedicalRecord(item));
}

export function backendRoleHome(role: Role) {
  if (role === 'doctor') return '/doctor/overview';
  if (role === 'paramedic') return '/emergency';
  return '/patient/overview';
}
