import type { Account } from 'src/types/pakhealth';

export const DEMO_PASSWORD = 'Demo@123';
export const DEMO_OTP = '123456';

export const DEMO_ACCOUNTS: Account[] = [
  {
    id: 'user-patient',
    name: 'Ayesha Khan',
    email: 'patient@pakhealth.demo',
    password: DEMO_PASSWORD,
    role: 'patient',
    patientId: 'p-ayesha',
    phone: '0300-5550142',
    city: 'Lahore',
  },
  {
    id: 'user-doctor',
    name: 'Dr. Sana Malik',
    email: 'doctor@pakhealth.demo',
    password: DEMO_PASSWORD,
    role: 'doctor',
    phone: '042-111-220-330',
    city: 'Lahore',
    title: 'Consultant Physician',
  },
  {
    id: 'user-paramedic',
    name: 'Usman Ali',
    email: 'paramedic@pakhealth.demo',
    password: DEMO_PASSWORD,
    role: 'paramedic',
    phone: '1122',
    city: 'Lahore',
    title: 'Emergency Paramedic',
  },
];
