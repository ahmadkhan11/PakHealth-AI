import { useContext } from 'react';
import {
  AccessContext,
  AuthContext,
  MedicalContext,
  NotificationContext,
  PatientContext,
} from './contexts';

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within PakHealthProvider');
  return value;
}

export function usePatient() {
  const value = useContext(PatientContext);
  if (!value) throw new Error('usePatient must be used within PakHealthProvider');
  return value;
}

export function useMedicalRecords() {
  const value = useContext(MedicalContext);
  if (!value) throw new Error('useMedicalRecords must be used within PakHealthProvider');
  return value;
}

export function useAccessControl() {
  const value = useContext(AccessContext);
  if (!value) throw new Error('useAccessControl must be used within PakHealthProvider');
  return value;
}

export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error('useNotifications must be used within PakHealthProvider');
  return value;
}
