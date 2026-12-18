import type { MedicalRecord, Patient, RecordInput, ScanDraft } from 'src/types/pakhealth';
import { nowISO, todayISO, uid } from 'src/utils/pakhealth/format';
import { layerForType } from 'src/utils/pakhealth/labels';

export function applyRecordToPatient(patient: Patient, record: MedicalRecord): Patient {
  const next: Patient = {
    ...patient,
    vitals: {
      bp: [...patient.vitals.bp],
      glucose: [...patient.vitals.glucose],
      hba1c: [...patient.vitals.hba1c],
    },
    lastCheckup: record.date || patient.lastCheckup,
  };

  if (record.type === 'blood-pressure') {
    const match = record.description.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (match) {
      next.vitals.bp.push({
        date: record.date,
        systolic: Number(match[1]),
        diastolic: Number(match[2]),
      });
    }
  }

  if (record.type === 'blood-sugar') {
    const match = record.description.match(/(\d{2,3})/);
    if (match) {
      next.vitals.glucose.push({ date: record.date, fasting: Number(match[1]) });
    }
  }

  const hba = record.labs?.find((item) => /hba1c/i.test(item.name));
  if (hba) {
    const value = Number.parseFloat(hba.result);
    if (!Number.isNaN(value)) {
      next.vitals.hba1c.push({ date: record.date, value });
    }
  }

  return next;
}

export function recordFromInput(input: RecordInput, verifier?: string): MedicalRecord {
  const verified = input.verificationStatus === 'verified';
  return {
    id: uid('rec'),
    patientId: input.patientId,
    layer: layerForType(input.type),
    type: input.type,
    date: input.date,
    diagnosis: input.diagnosis,
    doctorName: input.doctorName,
    facility: input.facility,
    description: input.description,
    attachments: input.attachments ?? [],
    verificationStatus: input.verificationStatus,
    medicines: input.medicines?.filter((item) => item.name.trim()),
    labs: input.labs?.filter((item) => item.name.trim()),
    verifiedBy: verified ? verifier : undefined,
    verifiedAt: verified ? nowISO() : undefined,
  };
}

export function recordFromDraft(draft: ScanDraft, verifier: string): MedicalRecord {
  const isLab = draft.docType === 'lab-report';
  const isRx = draft.docType === 'prescription';
  return {
    id: uid('rec'),
    patientId: draft.patientId,
    layer: 'general',
    type: isLab ? 'lab-report' : isRx ? 'prescription' : 'outpatient-visit',
    date: todayISO(),
    diagnosis: draft.diagnosis || (isLab ? 'Lab review' : 'Clinical document'),
    doctorName: draft.doctorName || verifier,
    facility: 'PakHealth demo verification',
    description: draft.notes || 'Added after simulated document review.',
    attachments: [{
      name: draft.fileName,
      kind: draft.mime === 'application/pdf' ? 'pdf' : draft.dataUrl ? 'image' : 'note',
    }],
    verificationStatus: 'verified',
    medicines: isRx && draft.medicineName
      ? [{
        name: draft.medicineName,
        dosage: draft.dosage,
        frequency: draft.frequency,
        duration: draft.duration,
      }]
      : undefined,
    labs: isLab ? draft.labs : undefined,
    verifiedBy: verifier,
    verifiedAt: nowISO(),
  };
}
