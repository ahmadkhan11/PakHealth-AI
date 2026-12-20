import { PageHeader } from 'src/components/pakhealth/chrome';
import { isBackendMode } from 'src/config/env';
import { EmergencyLookupForm } from './EmergencyLookupForm';

export default function LookupPage() {
  const backend = isBackendMode();
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={backend ? 'Emergency token' : 'CNIC lookup'}
        title={backend ? 'Open a limited emergency summary' : 'Find the emergency card'}
        description={backend
          ? 'Paste a patient-issued emergency token. Public CNIC lookup is not available on the backend.'
          : 'Enter the 13-digit dummy CNIC with or without dashes. Unknown numbers show an error instead of a chart.'}
      />
      <div className="max-w-xl rounded-xl border bg-card p-4">
        <EmergencyLookupForm large />
      </div>
    </div>
  );
}
