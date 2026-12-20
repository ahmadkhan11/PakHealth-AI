import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Button } from 'src/components/ui/button';
import { EmergencyCardView } from 'src/components/pakhealth/EmergencyCardView';
import { DemoNotice, EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { emergencyPayload, toEmergencyCard } from 'src/services/pakhealth/mockEmergencyService';
import { copyText } from 'src/utils/pakhealth/clipboard';
import { escapeHtml } from 'src/utils/pakhealth/format';
import { printHtmlDocument } from 'src/utils/pakhealth/print';
import { isBackendMode } from 'src/config/env';

export default function PatientEmergencyPage() {
  const { settings, busy } = useAuth();
  const { activePatient } = usePatient();
  const { issueEmergencyToken } = useMedicalRecords();
  const backend = isBackendMode();
  const [token, setToken] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState('');
  if (!activePatient) {
    if (backend && busy) return <EmptyState title="Loading chart" body="Opening the live emergency profile." />;
    return <EmptyState title="No emergency profile" body={backend ? 'Sign in with a patient account to open the emergency card.' : 'Open this page from the patient demo.'} />;
  }
  const patient = activePatient;
  const card = toEmergencyCard(patient);
  const payload = backend ? token : emergencyPayload(patient.cnic);

  function exportCard() {
    if (!settings.pdfExport) {
      toast.message(backend ? 'Turn on PDF export in Settings to open the print dialog.' : 'Turn on PDF export in Settings. The demo opens the browser print dialog.');
      return;
    }
    printHtmlDocument(`${patient.name} emergency card`, `
      <h1>PakHealth AI emergency card</h1>
      <p class="muted">${backend ? 'Limited emergency card.' : 'Demonstration only.'} Identifier ${escapeHtml(patient.emergencyId)}</p>
      <div class="card">
        <h2>Patient</h2>
        <p>${escapeHtml(card.name)} · Blood group ${escapeHtml(card.bloodGroup)}</p>
        <h2>Severe allergies</h2>
        <p>${escapeHtml(card.severeAllergies.join(', ') || 'None recorded')}</p>
        <h2>Active cardiac conditions</h2>
        <p>${escapeHtml(card.cardiac.join(', ') || 'None recorded')}</p>
        <h2>Active dialysis</h2>
        <p>${escapeHtml(card.dialysis ?? 'None recorded')}</p>
        <h2>Emergency contact</h2>
        <p>${escapeHtml(`${card.emergencyContact.name}, ${card.emergencyContact.relation}, ${card.emergencyContact.phone}`)}</p>
      </div>
    `);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Emergency QR"
        title="Limited card for emergencies"
        description={backend
          ? 'Create a one-time emergency token. A signed-in doctor can consume it. The backend does not support public CNIC lookup.'
          : 'The code carries a dummy access identifier. A paramedic demo can paste it or use the simulated scan. This is not a secure emergency login.'}
        actions={settings.pdfExport ? <Button type="button" variant="outline" onClick={exportCard}>Export PDF</Button> : undefined}
      />
      <DemoNotice>
        {backend
          ? 'The raw token is shown once. It expires and can be used only once. Emergency access returns identity, active allergies, and recent vitals only.'
          : 'Demonstration functionality only. Scanning this code does not bypass a real hospital system.'}
      </DemoNotice>
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="rounded-xl border bg-card p-4 text-center">
          {payload ? (
            <div className="inline-block rounded-xl bg-white p-3">
              <QRCodeSVG value={payload} size={180} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Create a token to generate a QR code.</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">{backend ? 'One-time emergency token' : 'Emergency access identifier'}</p>
          <p className="font-medium">{backend ? (expiresAt ? `Expires ${expiresAt}` : 'No token yet') : patient.emergencyId}</p>
          <p className="mt-2 break-all text-xs text-muted-foreground">{payload}</p>
          {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
          {backend && (
            <Button
              type="button"
              className="mt-3"
              disabled={busy}
              onClick={async () => {
                setError('');
                const result = await issueEmergencyToken();
                if (!result.ok) {
                  setError(result.message);
                  return;
                }
                setToken(result.data.token);
                setExpiresAt(result.data.expiresAt);
              }}
            >
              Create emergency token
            </Button>
          )}
          <Button
            type="button"
            className="mt-3"
            variant="outline"
            disabled={!payload}
            onClick={async () => {
              const copied = await copyText(payload);
              if (copied) toast.success('QR payload copied');
              else toast.error('The browser blocked copying. The payload is shown above the button.');
            }}
          >
            Copy payload
          </Button>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium">Patient preview of the emergency card</p>
          <EmergencyCardView card={card} large />
        </div>
      </div>
    </div>
  );
}
