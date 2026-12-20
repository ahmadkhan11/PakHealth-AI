import { ScannerWorkspace } from 'src/components/pakhealth/ScannerWorkspace';
import { PageHeader } from 'src/components/pakhealth/chrome';
import { isBackendMode } from 'src/config/env';

export default function ScannerPage() {
  const backend = isBackendMode();
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="AI report scanner"
        title={backend ? 'Review an extracted report' : 'Review a simulated extraction'}
        description={backend
          ? 'Upload a synthetic PDF or image. Confirm the extracted fields to save a pending record. Doctor verification is a separate backend step.'
          : 'Upload a prescription, lab report, or medical document. The preview is real. The extracted fields are a frontend simulation.'}
      />
      <ScannerWorkspace mode="patient" />
    </div>
  );
}
