import type { MedicalRecord, MedicineLine, Patient, SafetyAlert, ScenarioId } from 'src/types/pakhealth';
import { layerForType } from 'src/utils/pakhealth/labels';
import { nowISO, todayISO, uid } from 'src/utils/pakhealth/format';

const PENICILLIN = ['amoxicillin', 'amoxil', 'ampicillin', 'augmentin', 'co-amoxiclav', 'penicillin'];
const RENAL = ['ibuprofen', 'brufen', 'diclofenac', 'naproxen', 'gentamicin', 'voltaren'];

function medsOf(record: MedicalRecord) {
  return (record.medicines ?? []).map((item) => item.name.toLowerCase());
}

function makeAlert(
  patientId: string,
  partial: Omit<SafetyAlert, 'id' | 'patientId' | 'createdAt' | 'status'>,
): SafetyAlert {
  return {
    ...partial,
    id: uid('alert'),
    patientId,
    createdAt: nowISO(),
    status: 'open',
  };
}

export function evaluateSafety(patient: Patient, record: MedicalRecord): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const meds = medsOf(record);
  const active = patient.activeMedications.map((item) => item.name.toLowerCase());
  const allergies = patient.allergies.map((item) => item.name.toLowerCase());

  const penicillinAllergy = allergies.some((item) => item.includes('penicillin'));
  const penicillinDrug = meds.some((med) => PENICILLIN.some((name) => med.includes(name)));
  if (penicillinAllergy && penicillinDrug) {
    alerts.push(makeAlert(patient.id, {
      severity: 'critical',
      title: 'Allergy conflict: penicillin-group medicine',
      history: `${patient.name} has a recorded penicillin allergy.`,
      trigger: `Prescription includes ${record.medicines?.map((item) => item.name).join(', ')}.`,
      explanation: 'In this demonstration, amoxicillin and related names are treated as the penicillin group. This is a simulated conflict, not clinical advice.',
      action: 'Hold the demonstration prescription and review a non-penicillin alternative with the treating doctor.',
      ruleId: 'allergy-penicillin',
    }));
  }

  const kidney = patient.conditions.some((item) => /kidney|ckd|dialys/i.test(item.name)) || Boolean(patient.dialysisActive);
  const renalDrug = meds.some((med) => RENAL.some((name) => med.includes(name)));
  if (kidney && renalDrug) {
    alerts.push(makeAlert(patient.id, {
      severity: 'high',
      title: 'Kidney risk: medicine on the renal-risk list',
      history: `${patient.name} has kidney disease${patient.dialysisActive ? ' and an active dialysis record' : ''} in this demo chart.`,
      trigger: `New medicine flagged: ${record.medicines?.map((item) => item.name).join(', ')}.`,
      explanation: 'Ibuprofen, diclofenac, naproxen and gentamicin are on the predefined renal-risk list. The rule is for demonstration only.',
      action: 'Do not treat this alert as a prescribing decision. Ask the nephrology demo reviewer to confirm the chart.',
      ruleId: 'kidney-risk',
    }));
  }

  const hba = (record.labs ?? []).find((item) => /hba1c/i.test(item.name));
  if (hba) {
    const current = Number.parseFloat(hba.result);
    const series = [...patient.vitals.hba1c].sort((a, b) => a.date.localeCompare(b.date));
    const previous = [...series].reverse().find((item) => item.value !== current);
    if (previous && !Number.isNaN(current) && current > previous.value + 0.4) {
      alerts.push(makeAlert(patient.id, {
        severity: 'moderate',
        title: 'HbA1c trend is worsening',
        history: `Previous HbA1c on ${previous.date} was ${previous.value}%.`,
        trigger: `Current HbA1c result is ${current}%.`,
        explanation: 'The demonstration trend rule opens a warning when HbA1c rises by more than 0.4 points from an earlier dummy result.',
        action: 'Schedule a follow-up conversation. This warning is not a diagnosis.',
        ruleId: 'hba1c-trend',
      }));
    }
  }

  const pairs: { a: string; b: string; severity: 'high' | 'moderate'; title: string }[] = [
    { a: 'warfarin', b: 'aspirin', severity: 'high', title: 'Drug interaction: warfarin and aspirin' },
    { a: 'warfarin', b: 'ibuprofen', severity: 'high', title: 'Drug interaction: warfarin and ibuprofen' },
    { a: 'atorvastatin', b: 'clarithromycin', severity: 'moderate', title: 'Drug interaction: atorvastatin and clarithromycin' },
  ];

  pairs.forEach((pair) => {
    const has = (list: string[], token: string) => list.some((item) => item.includes(token));
    const conflict = (has(meds, pair.a) && has(active, pair.b))
      || (has(meds, pair.b) && has(active, pair.a))
      || (has(meds, pair.a) && has(meds, pair.b));
    if (!conflict) return;
    alerts.push(makeAlert(patient.id, {
      severity: pair.severity,
      title: pair.title,
      history: `Current demo medicines include ${patient.activeMedications.map((item) => item.name).join(', ') || 'none'}.`,
      trigger: `The new entry mentions ${record.medicines?.map((item) => item.name).join(', ') || record.diagnosis}.`,
      explanation: 'This pair is on a short predefined interaction list used only for the PakHealth demonstration.',
      action: 'Flag the chart for a pharmacist-style review inside the demo. Do not change real medicines from this screen.',
      ruleId: `interaction-${pair.a}-${pair.b}`,
    }));
  });

  if (alerts.length === 0) {
    alerts.push(makeAlert(patient.id, {
      severity: 'informational',
      title: 'Demonstration check found no matching rule',
      history: 'Allergy, kidney, HbA1c and interaction rules were compared with this entry.',
      trigger: record.diagnosis || record.type,
      explanation: 'No predefined demonstration rule matched. This does not mean a real medicine is safe.',
      action: 'Continue the ordinary verification workflow.',
      ruleId: 'no-rule',
    }));
  }

  return alerts;
}

function medicine(name: string, dosage: string, frequency: string, duration: string): MedicineLine {
  return { name, dosage, frequency, duration };
}

export function buildScenarioRecord(scenario: ScenarioId, patientId: string): MedicalRecord {
  const date = todayISO();
  if (scenario === 'kidney') {
    return {
      id: uid('rec'),
      patientId,
      layer: 'general',
      type: 'prescription',
      date,
      diagnosis: 'Musculoskeletal pain',
      doctorName: 'Dr. Leila Rahman',
      facility: 'Demo clinic',
      description: 'Demonstration prescription created from the kidney-risk scenario.',
      attachments: [{ name: 'scenario-ibuprofen.pdf', kind: 'note' }],
      verificationStatus: 'verified',
      medicines: [medicine('Ibuprofen', '400 mg', 'Three times daily', '5 days')],
      verifiedBy: 'Demonstration scenario',
      verifiedAt: nowISO(),
    };
  }
  if (scenario === 'hba1c') {
    return {
      id: uid('rec'),
      patientId,
      layer: 'general',
      type: 'lab-report',
      date,
      diagnosis: 'Repeat HbA1c',
      doctorName: 'Dr. Hina Shah',
      facility: 'Demo laboratory',
      description: 'Demonstration lab created from the HbA1c trend scenario.',
      attachments: [{ name: 'scenario-hba1c.pdf', kind: 'pdf' }],
      verificationStatus: 'verified',
      labs: [{ name: 'HbA1c', result: '9.1', unit: '%', referenceRange: '< 7.0', abnormal: true }],
      verifiedBy: 'Demonstration scenario',
      verifiedAt: nowISO(),
    };
  }
  if (scenario === 'interaction') {
    return {
      id: uid('rec'),
      patientId,
      layer: 'general',
      type: 'prescription',
      date,
      diagnosis: 'Requested antiplatelet add-on',
      doctorName: 'Dr. Tariq Hussain',
      facility: 'Demo cardiology clinic',
      description: 'Demonstration prescription created to show a warfarin interaction.',
      attachments: [{ name: 'scenario-aspirin.pdf', kind: 'note' }],
      verificationStatus: 'verified',
      medicines: [medicine('Aspirin', '75 mg', 'Once daily', '30 days')],
      verifiedBy: 'Demonstration scenario',
      verifiedAt: nowISO(),
    };
  }
  return {
    id: uid('rec'),
    patientId,
    layer: layerForType('prescription'),
    type: 'prescription',
    date,
    diagnosis: 'Dental abscess',
    doctorName: 'Dr. Bilal Ahmed',
    facility: 'Demo dental clinic',
    description: 'Demonstration prescription created from the allergy scenario.',
    attachments: [{ name: 'scenario-amoxicillin.jpg', kind: 'image' }],
    verificationStatus: 'verified',
    medicines: [medicine('Amoxicillin', '500 mg', 'Three times daily', '7 days')],
    verifiedBy: 'Demonstration scenario',
    verifiedAt: nowISO(),
  };
}

export function scenarioPatientId(scenario: ScenarioId) {
  return scenario === 'interaction' ? 'p-hassan' : 'p-ayesha';
}

export function scenarioTitle(scenario: ScenarioId) {
  if (scenario === 'allergy') return 'Allergy conflict';
  if (scenario === 'kidney') return 'Kidney risk';
  if (scenario === 'hba1c') return 'HbA1c trend';
  return 'Drug interaction';
}
