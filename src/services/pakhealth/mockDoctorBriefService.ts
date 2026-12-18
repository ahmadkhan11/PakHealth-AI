import type { Brief, Patient, SafetyAlert, MedicalRecord } from 'src/types/pakhealth';
import { formatDate, nowISO } from 'src/utils/pakhealth/format';
import { alertHiddenFromDoctor } from 'src/utils/pakhealth/privacy';

export function buildDoctorBrief(
  patient: Patient,
  records: MedicalRecord[],
  alerts: SafetyAlert[],
  variant: number,
  includeSpecific = true,
): Brief {
  const hba = [...patient.vitals.hba1c].sort((a, b) => a.date.localeCompare(b.date));
  const current = hba.length ? hba[hba.length - 1] : undefined;
  const previous = hba.length > 1 ? hba[hba.length - 2] : undefined;
  const active = patient.conditions
    .filter((item) => item.status !== 'resolved' && (includeSpecific || item.layer === 'general'))
    .map((item) => item.name);
  const open = alerts.filter((item) => (
    item.patientId === patient.id
    && item.status === 'open'
    && !alertHiddenFromDoctor(patient, item, includeSpecific)
  ));
  const recent = [...records]
    .filter((item) => item.patientId === patient.id && (includeSpecific || item.layer === 'general'))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const allergy = patient.allergies.map((item) => item.name).join(', ');
  const v = ((variant % 3) + 3) % 3;

  const bullet1 = active.length
    ? `Patient has a history of ${active.slice(0, 3).join(', ')}.`
    : 'No active long-term conditions are stored in this demonstration chart.';
  const bullet2 = previous && current
    ? `Recent HbA1c increased from ${previous.value}% to ${current.value}%.`
    : current
      ? `Latest HbA1c on file is ${current.value}%.`
      : `Last recorded checkup was ${patient.lastCheckup ? formatDate(patient.lastCheckup) : 'not dated'}.`;
  const bullet3 = allergy
    ? `${allergy} allergy recorded; prescription verification requires review.`
    : open[0]
      ? `Open demonstration alert: ${open[0].title}.`
      : 'No allergy is marked severe, and no open demonstration alert is attached.';

  const wording: [string, string, string][] = [
    [bullet1, bullet2, bullet3],
    [
      bullet1.replace('has a history of', 'is followed for'),
      bullet2.replace('increased from', 'changed from'),
      allergy
        ? `Check every new prescription against the recorded ${allergy.toLowerCase()} allergy.`
        : 'Use the safety centre before signing a new demonstration prescription.',
    ],
    [
      `${patient.name.split(' ')[0]}'s chart lists ${active.slice(0, 2).join(' and ') || 'no active condition'}.`,
      bullet2,
      open.length
        ? `${open.length} open demonstration alert${open.length === 1 ? '' : 's'} should be read before the visit ends.`
        : 'No open demonstration alert is waiting on this chart.',
    ],
  ];

  const historyLine = recent.length
    ? recent.map((item) => `${formatDate(item.date)}: ${item.diagnosis} (${item.facility})`).join(' ')
    : 'No timeline entries are stored yet.';

  const riskLine = open.length
    ? open.map((item) => `${item.severity.toUpperCase()}: ${item.title}`).join(' · ')
    : 'The demonstration rule set has no open alert for this patient.';
  const accessLine = includeSpecific
    ? ''
    : ' Specific History is hidden by the patient, so this brief uses General History only.';

  return {
    patientId: patient.id,
    overview: `${patient.name}, ${patient.age} years, ${patient.gender.toLowerCase()}, blood group ${patient.bloodGroup}, ${patient.city}. Dummy CNIC ${patient.cnic}. Emergency contact ${patient.emergencyContact.name} (${patient.emergencyContact.relation}, ${patient.emergencyContact.phone}).`,
    history: `Active medicines in the demo: ${patient.activeMedications.map((item) => `${item.name} ${item.dose}`).join(', ') || 'none'}. Recent chart: ${historyLine}`,
    risks: `${riskLine} Follow-up should stay with the clinician already named on the chart. This brief is a filled template, not an AI diagnosis.${accessLine}`,
    bullets: wording[v],
    generatedAt: nowISO(),
    variant: v,
  };
}

export function briefToText(brief: Brief) {
  return [
    'Patient overview',
    brief.overview,
    '',
    'Important medical history',
    brief.history,
    '',
    'Current risks and follow-up',
    brief.risks,
    '',
    'Three-point summary',
    ...brief.bullets.map((item) => `• ${item}`),
    '',
    'PakHealth AI demonstration brief. Not clinical advice.',
  ].join('\n');
}
