import { useParams } from 'react-router';
import { MedicalHistory } from 'src/components/pakhealth/MedicalHistory';
import { EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { useAuth, usePatient } from 'src/context/pakhealth/hooks';
import type { RecordLayer } from 'src/types/pakhealth';
import { isBackendMode } from 'src/config/env';

export default function HistoryPage() {
  const { layer } = useParams();
  const { busy } = useAuth();
  const { activePatient } = usePatient();
  const backend = isBackendMode();
  const locked: RecordLayer | 'all' = layer === 'general' || layer === 'specific' ? layer : 'all';
  if (!activePatient) {
    if (backend && busy) return <EmptyState title="Loading chart" body="Opening the live patient chart." />;
    return <EmptyState title="No patient chart" body={backend ? 'Sign in with a patient account to open a history.' : 'Sign in with the patient demo to open a history.'} />;
  }
  const title = locked === 'general' ? 'General History' : locked === 'specific' ? 'Specific History' : 'My Medical History';
  const description = locked === 'general'
    ? 'Blood pressure, sugar logs, seasonal illness, fever, outpatient visits, everyday prescriptions and routine labs.'
    : locked === 'specific'
      ? 'Cardiac, kidney, dialysis, diabetes complications, oncology, and family history.'
      : 'One chronological chart with a clear split between everyday care and sensitive specific history.';
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Medical history" title={title} description={description} />
      <MedicalHistory key={locked} patient={activePatient} audience="patient" lockedLayer={locked} />
    </div>
  );
}
