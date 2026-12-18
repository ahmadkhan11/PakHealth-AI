import { PageHeader } from 'src/components/pakhealth/chrome';
import { EmergencyLookupForm } from './EmergencyLookupForm';

export default function LookupPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="CNIC lookup"
        title="Find the emergency card"
        description="Enter the 13-digit dummy CNIC with or without dashes. Unknown numbers show an error instead of a chart."
      />
      <div className="max-w-xl rounded-xl border bg-card p-4">
        <EmergencyLookupForm large />
      </div>
    </div>
  );
}
