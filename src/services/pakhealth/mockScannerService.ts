import { appConfig } from 'src/config/env';
import type { DocType, LabValue, ScanDraft } from 'src/types/pakhealth';
import { nowISO, uid } from 'src/utils/pakhealth/format';
import { delay } from './delay';

export interface ExtractedDocument {
  confidence: number;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  doctorName: string;
  diagnosis: string;
  labs: LabValue[];
  notes: string;
}

const emptyMeds = {
  medicineName: '',
  dosage: '',
  frequency: '',
  duration: '',
};

function prescription(partial: Partial<ExtractedDocument>): ExtractedDocument {
  return {
    confidence: 86,
    medicineName: 'Amoxicillin',
    dosage: '500 mg',
    frequency: 'Three times daily',
    duration: '7 days',
    doctorName: 'Dr. Bilal Ahmed',
    diagnosis: 'Dental abscess',
    labs: [],
    notes: 'Simulated extraction. The file was not read by an OCR or handwriting model.',
    ...partial,
  };
}

function lab(partial: Partial<ExtractedDocument>): ExtractedDocument {
  return {
    confidence: 93,
    ...emptyMeds,
    doctorName: 'Dr. Hina Shah',
    diagnosis: 'Diabetes follow-up labs',
    labs: [
      { name: 'HbA1c', result: '8.4', unit: '%', referenceRange: '< 7.0', abnormal: true },
      { name: 'Fasting glucose', result: '162', unit: 'mg/dL', referenceRange: '70–99', abnormal: true },
    ],
    notes: 'Simulated lab extraction using a predefined dummy report.',
    ...partial,
  };
}

export async function extractDocument(docType: DocType, fileName: string): Promise<ExtractedDocument> {
  await delay(900);
  if (!appConfig.enableAiSimulation || !appConfig.enableMockData) {
    throw new Error('AI simulation is turned off in this environment.');
  }
  const name = fileName.toLowerCase();

  if (name.includes('ibuprofen') || name.includes('brufen')) {
    return prescription({
      confidence: 84,
      medicineName: 'Ibuprofen',
      dosage: '400 mg',
      frequency: 'Three times daily',
      duration: '5 days',
      doctorName: 'Dr. Leila Rahman',
      diagnosis: 'Knee pain',
      notes: 'Simulated extraction selected ibuprofen because the file name matched a demo keyword.',
    });
  }

  if (name.includes('aspirin')) {
    return prescription({
      confidence: 88,
      medicineName: 'Aspirin',
      dosage: '75 mg',
      frequency: 'Once daily',
      duration: '30 days',
      doctorName: 'Dr. Tariq Hussain',
      diagnosis: 'Cardiovascular protection query',
      notes: 'Simulated extraction selected aspirin because the file name matched a demo keyword.',
    });
  }

  if (name.includes('metformin')) {
    return prescription({
      confidence: 91,
      medicineName: 'Metformin',
      dosage: '500 mg',
      frequency: 'Twice daily',
      duration: '30 days',
      doctorName: 'Dr. Sana Malik',
      diagnosis: 'Type 2 diabetes refill',
      notes: 'Simulated refill extraction. No handwriting was recognised.',
    });
  }

  if (name.includes('cbc') || (docType === 'lab-report' && name.includes('blood'))) {
    return lab({
      confidence: 90,
      diagnosis: 'Complete blood count',
      labs: [
        { name: 'Hemoglobin', result: '10.2', unit: 'g/dL', referenceRange: '12.0–15.0', abnormal: true },
        { name: 'WBC', result: '7.4', unit: '10^9/L', referenceRange: '4.0–11.0', abnormal: false },
      ],
      notes: 'Simulated CBC extraction from predefined dummy values.',
    });
  }

  if (docType === 'lab-report' || name.includes('hba1c') || name.includes('lab')) {
    return lab({});
  }

  if (docType === 'medical-document') {
    return prescription({
      confidence: 79,
      ...emptyMeds,
      medicineName: '',
      diagnosis: 'Outpatient review',
      doctorName: 'Dr. Sana Malik',
      notes: 'Simulated document note. No medicine line was extracted for this file type.',
    });
  }

  return prescription({});
}

export function draftFromExtraction(
  patientId: string,
  docType: DocType,
  file: { name: string; type: string; dataUrl: string | null },
  extracted: ExtractedDocument,
): ScanDraft {
  return {
    id: uid('draft'),
    patientId,
    docType,
    fileName: file.name,
    mime: file.type || 'application/octet-stream',
    dataUrl: file.dataUrl,
    confidence: extracted.confidence,
    status: 'extracted',
    simulated: true,
    medicineName: extracted.medicineName,
    dosage: extracted.dosage,
    frequency: extracted.frequency,
    duration: extracted.duration,
    doctorName: extracted.doctorName,
    diagnosis: extracted.diagnosis,
    labs: extracted.labs,
    notes: extracted.notes,
    createdAt: nowISO(),
  };
}
