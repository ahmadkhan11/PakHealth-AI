import { ScannerWorkspace } from 'src/components/pakhealth/ScannerWorkspace';
import { PageHeader } from 'src/components/pakhealth/chrome';

export default function VerifyPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Prescription verification"
        title="Review, edit, then sign"
        description="Verify & Sign confirms the simulated extraction, files it on the timeline, and runs the demonstration safety rules."
      />
      <ScannerWorkspace mode="doctor" />
    </div>
  );
}
