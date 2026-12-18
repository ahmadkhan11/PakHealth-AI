import { ScannerWorkspace } from 'src/components/pakhealth/ScannerWorkspace';
import { PageHeader } from 'src/components/pakhealth/chrome';

export default function ScannerPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI report scanner"
        title="Review a simulated extraction"
        description="Upload a prescription, lab report, or medical document. The preview is real. The extracted fields are a frontend simulation."
      />
      <ScannerWorkspace mode="patient" />
    </div>
  );
}
