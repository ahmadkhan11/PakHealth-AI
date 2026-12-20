import type { DocType, RecordLayer, RecordType, Role, Severity, VerificationStatus } from 'src/types/pakhealth';

export const ROLE_LABEL: Record<Role, string> = {
  patient: 'Patient',
  doctor: 'Doctor',
  paramedic: 'Emergency Paramedic',
};

export const RECORD_TYPE_META: { value: RecordType; label: string; layer: RecordLayer }[] = [
  { value: 'blood-pressure', label: 'Blood pressure', layer: 'general' },
  { value: 'blood-sugar', label: 'Blood sugar', layer: 'general' },
  { value: 'seasonal-illness', label: 'Seasonal illness', layer: 'general' },
  { value: 'fever-flu', label: 'Fever and flu', layer: 'general' },
  { value: 'outpatient-visit', label: 'Outpatient visit', layer: 'general' },
  { value: 'prescription', label: 'Prescription', layer: 'general' },
  { value: 'lab-report', label: 'Lab report', layer: 'general' },
  { value: 'cardiac', label: 'Cardiac', layer: 'specific' },
  { value: 'kidney', label: 'Kidney', layer: 'specific' },
  { value: 'dialysis', label: 'Dialysis', layer: 'specific' },
  { value: 'diabetes-complication', label: 'Diabetes complication', layer: 'specific' },
  { value: 'oncology', label: 'Oncology', layer: 'specific' },
  { value: 'genetic-family', label: 'Genetic and family history', layer: 'specific' },
];

export function typeLabel(type: RecordType) {
  return RECORD_TYPE_META.find((item) => item.value === type)?.label ?? type;
}

export function layerForType(type: RecordType): RecordLayer {
  return RECORD_TYPE_META.find((item) => item.value === type)?.layer ?? 'general';
}

export function layerLabel(layer: RecordLayer) {
  return layer === 'general' ? 'General History' : 'Specific History';
}

export function statusLabel(status: VerificationStatus) {
  if (status === 'verified') return 'Verified';
  if (status === 'rejected') return 'Rejected';
  return 'Pending';
}

export function severityLabel(severity: Severity) {
  if (severity === 'critical') return 'Critical';
  if (severity === 'high') return 'High';
  if (severity === 'moderate') return 'Moderate';
  return 'Informational';
}

export function docTypeLabel(type: DocType) {
  if (type === 'prescription') return 'Prescription';
  if (type === 'lab-report') return 'Lab report';
  return 'Medical document';
}

export const DEMO_CNIC = '35202-1234567-1';
