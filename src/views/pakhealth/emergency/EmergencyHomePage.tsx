import { Siren } from 'lucide-react';
import { PageHeader } from 'src/components/pakhealth/chrome';
import { EmergencyLookupForm } from './EmergencyLookupForm';
import { isBackendMode } from 'src/config/env';

export default function EmergencyHomePage() {
  const backend = isBackendMode();
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-secondary px-5 py-6 text-secondary-foreground">
        <div className="flex items-center gap-3">
          <Siren className="size-8" />
          <div>
            <p className="text-xs uppercase tracking-wide text-white/70">{backend ? 'Backend emergency access' : 'Paramedic demonstration'}</p>
            <h1 className="text-3xl font-semibold">Emergency access</h1>
          </div>
        </div>
        <p className="mt-3 max-w-2xl text-sm text-white/80">
          {backend
            ? 'Consume a patient-issued one-time token. Doctor and paramedic accounts receive a minimum emergency summary only.'
            : 'Look up a dummy CNIC or simulate a QR scan. The card that opens shows only emergency fields.'}
        </p>
      </div>
      <PageHeader
        title={backend ? 'Use an emergency token' : 'Start a demonstration lookup'}
        description={backend
          ? 'Public CNIC lookup is not available. Paste the token issued by the patient.'
          : 'Try dummy CNIC 35202-1234567-1, or scan the patient QR by pasting its payload.'}
      />
      <div className="max-w-xl rounded-xl border bg-card p-4">
        <EmergencyLookupForm large />
      </div>
    </div>
  );
}
