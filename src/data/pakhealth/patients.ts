import type { Patient } from 'src/types/pakhealth';
import { uid } from 'src/utils/pakhealth/format';

export const SEED_PATIENTS: Patient[] = [
  {
    id: 'p-ayesha',
    name: 'Ayesha Khan',
    cnic: '35202-1234567-1',
    bloodGroup: 'O+',
    age: 54,
    gender: 'Female',
    dob: '1972-04-18',
    city: 'Lahore',
    phone: '0300-5550142',
    emergencyContact: {
      name: 'Imran Khan',
      relation: 'Son',
      phone: '0300-5550191',
    },
    lastCheckup: '2026-01-12',
    allergies: [{ name: 'Penicillin', severity: 'severe' }],
    conditions: [
      { id: 'c1', name: 'Type 2 diabetes mellitus', since: '2016-03-01', status: 'active', severity: 'high', layer: 'specific' },
      { id: 'c2', name: 'Hypertension', since: '2018-06-12', status: 'active', severity: 'moderate', layer: 'general' },
      { id: 'c3', name: 'Ischemic heart disease', since: '2019-05-11', status: 'active', severity: 'high', layer: 'specific' },
      { id: 'c4', name: 'Chronic kidney disease', since: '2021-02-17', status: 'active', severity: 'critical', layer: 'specific' },
      { id: 'c5', name: 'Maintenance hemodialysis', since: '2024-10-03', status: 'active', severity: 'critical', layer: 'specific' },
    ],
    activeMedications: [
      { name: 'Metformin', dose: '500 mg', frequency: 'Twice daily' },
      { name: 'Amlodipine', dose: '5 mg', frequency: 'Once daily' },
      { name: 'Furosemide', dose: '40 mg', frequency: 'Once daily' },
    ],
    emergencyId: 'PH-EMG-AYE-35202',
    cardiacActive: ['Ischemic heart disease (stable angina)'],
    dialysisActive: 'Hemodialysis, three sessions weekly',
    vitals: {
      bp: [
        { date: '2025-01-14', systolic: 138, diastolic: 86 },
        { date: '2025-03-18', systolic: 142, diastolic: 88 },
        { date: '2025-05-20', systolic: 146, diastolic: 92 },
        { date: '2025-07-22', systolic: 150, diastolic: 94 },
        { date: '2025-09-16', systolic: 144, diastolic: 90 },
        { date: '2025-11-02', systolic: 148, diastolic: 92 },
        { date: '2026-01-12', systolic: 152, diastolic: 94 },
      ],
      glucose: [
        { date: '2025-01-14', fasting: 126 },
        { date: '2025-03-18', fasting: 132 },
        { date: '2025-05-20', fasting: 138 },
        { date: '2025-07-22', fasting: 144 },
        { date: '2025-09-16', fasting: 151 },
        { date: '2025-11-02', fasting: 158 },
        { date: '2026-01-12', fasting: 164 },
      ],
      hba1c: [
        { date: '2024-06-11', value: 6.9 },
        { date: '2025-01-15', value: 7.2 },
        { date: '2025-11-02', value: 8.4 },
      ],
    },
  },
  {
    id: 'p-hassan',
    name: 'Hassan Raza',
    cnic: '42101-7654321-9',
    bloodGroup: 'B+',
    age: 41,
    gender: 'Male',
    dob: '1985-09-02',
    city: 'Karachi',
    phone: '0321-4449088',
    emergencyContact: {
      name: 'Sara Raza',
      relation: 'Wife',
      phone: '0321-4449011',
    },
    lastCheckup: '2025-12-04',
    allergies: [{ name: 'Sulfa drugs', severity: 'moderate' }],
    conditions: [
      { id: 'c6', name: 'Colon adenocarcinoma, surveillance', since: '2022-04-19', status: 'monitoring', severity: 'high', layer: 'specific' },
      { id: 'c7', name: 'Atrial fibrillation', since: '2023-01-08', status: 'active', severity: 'high', layer: 'specific' },
      { id: 'c8', name: 'Hyperlipidemia', since: '2021-11-02', status: 'active', severity: 'moderate', layer: 'general' },
    ],
    activeMedications: [
      { name: 'Warfarin', dose: '5 mg', frequency: 'Once daily' },
      { name: 'Atorvastatin', dose: '20 mg', frequency: 'At night' },
    ],
    emergencyId: 'PH-EMG-HAS-42101',
    cardiacActive: ['Atrial fibrillation'],
    dialysisActive: null,
    vitals: {
      bp: [
        { date: '2025-04-02', systolic: 128, diastolic: 82 },
        { date: '2025-07-09', systolic: 126, diastolic: 80 },
        { date: '2025-10-14', systolic: 130, diastolic: 84 },
        { date: '2025-12-04', systolic: 124, diastolic: 78 },
      ],
      glucose: [
        { date: '2025-04-02', fasting: 96 },
        { date: '2025-07-09', fasting: 94 },
        { date: '2025-10-14', fasting: 99 },
        { date: '2025-12-04', fasting: 92 },
      ],
      hba1c: [
        { date: '2025-04-02', value: 5.4 },
        { date: '2025-10-14', value: 5.5 },
      ],
    },
  },
  {
    id: 'p-fatima',
    name: 'Fatima Noor',
    cnic: '37405-9988776-3',
    bloodGroup: 'A-',
    age: 29,
    gender: 'Female',
    dob: '1997-01-26',
    city: 'Islamabad',
    phone: '0333-2210076',
    emergencyContact: {
      name: 'Noor Jahan',
      relation: 'Mother',
      phone: '0333-2210090',
    },
    lastCheckup: '2025-12-20',
    allergies: [{ name: 'Dust', severity: 'moderate' }],
    conditions: [
      { id: 'c9', name: 'Beta thalassemia trait', since: '2014-08-01', status: 'monitoring', severity: 'moderate', layer: 'specific' },
      { id: 'c10', name: 'Seasonal allergic rhinitis', since: '2019-03-15', status: 'active', severity: 'informational', layer: 'general' },
    ],
    activeMedications: [
      { name: 'Cetirizine', dose: '10 mg', frequency: 'At night when needed' },
    ],
    emergencyId: 'PH-EMG-FAT-37405',
    cardiacActive: [],
    dialysisActive: null,
    vitals: {
      bp: [
        { date: '2025-03-11', systolic: 112, diastolic: 72 },
        { date: '2025-07-02', systolic: 116, diastolic: 74 },
        { date: '2025-10-08', systolic: 110, diastolic: 70 },
        { date: '2025-12-20', systolic: 114, diastolic: 73 },
      ],
      glucose: [
        { date: '2025-03-11', fasting: 88 },
        { date: '2025-07-02', fasting: 91 },
        { date: '2025-12-20', fasting: 86 },
      ],
      hba1c: [{ date: '2025-07-02', value: 5.1 }],
    },
  },
];

export function createRegisteredPatient(input: {
  name: string;
  phone: string;
  city: string;
}): Patient {
  const id = uid('p');
  return {
    id,
    name: input.name,
    cnic: '99999-0000000-1',
    bloodGroup: 'Unknown',
    age: 32,
    gender: 'Female',
    dob: '1994-01-01',
    city: input.city || 'Lahore',
    phone: input.phone,
    emergencyContact: {
      name: 'Not set',
      relation: 'Contact',
      phone: input.phone || '—',
    },
    lastCheckup: '',
    allergies: [],
    conditions: [],
    activeMedications: [],
    emergencyId: `PH-EMG-${id.slice(-6).toUpperCase()}`,
    cardiacActive: [],
    dialysisActive: null,
    vitals: { bp: [], glucose: [], hba1c: [] },
  };
}
