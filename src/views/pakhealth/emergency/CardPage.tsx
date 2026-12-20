import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from 'src/components/ui/button';
import { EmergencyCardView } from 'src/components/pakhealth/EmergencyCardView';
import { DemoNotice, EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { lookupEmergencyPatient, type EmergencyCardData } from 'src/services/pakhealth/mockEmergencyService';
import { escapeHtml } from 'src/utils/pakhealth/format';
import { printHtmlDocument } from 'src/utils/pakhealth/print';
import { isBackendMode } from 'src/config/env';

export default function EmergencyCardPage() {
  const [params] = useSearchParams();
  const { settings } = useAuth();
  const { patients } = usePatient();
  const { lastLookupCnic } = useMedicalRecords();
  const backend = isBackendMode();
  const cnic = params.get('cnic') || lastLookupCnic || '';
  const [card, setCard] = useState<EmergencyCardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    async function load() {
      if (backend) {
        const raw = sessionStorage.getItem('pakhealth.backend.emergency-card');
        if (!raw) return;
        try {
          setCard(JSON.parse(raw) as EmergencyCardData);
        } catch {
          setError('The emergency summary could not be read.');
        }
        return;
      }
      if (!cnic) return;
      setLoading(true);
      setError('');
      const result = await lookupEmergencyPatient(cnic, patients);
      if (!live) return;
      setLoading(false);
      if (!result.ok) {
        setCard(null);
        setError(result.message);
        return;
      }
      setCard(result.card);
    }
    void load();
    return () => {
      live = false;
    };
  }, [backend, cnic, patients]);

  function exportCard() {
    if (!card) return;
    if (!settings.pdfExport) {
      toast.message('Turn on PDF export in Settings to print this card.');
      return;
    }
    printHtmlDocument('Emergency card', `
      <h1>${escapeHtml(card.name)}</h1>
      <div class="card">
        <p>Blood group: ${escapeHtml(card.bloodGroup)}</p>
        <p>Severe allergies: ${escapeHtml(card.severeAllergies.join(', ') || 'None recorded')}</p>
        <p>Active cardiac conditions: ${escapeHtml(card.cardiac.join(', ') || 'None recorded')}</p>
        <p>Active dialysis: ${escapeHtml(card.dialysis ?? 'None recorded')}</p>
        <p>Emergency contact: ${escapeHtml(`${card.emergencyContact.name}, ${card.emergencyContact.relation}, ${card.emergencyContact.phone}`)}</p>
      </div>
    `);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Emergency patient card"
        title={card ? card.name : 'Emergency card'}
        description={backend ? 'Large type for roadside or ambulance use. Private history is not on this card.' : 'Large type for a roadside or ambulance demonstration. Private history is not on this card.'}
        actions={card && settings.pdfExport ? <Button type="button" variant="secondary" onClick={exportCard}>Export PDF</Button> : undefined}
      />
      <DemoNotice>
        {backend
          ? 'Backend emergency access returns identity, blood group, critical allergies, general critical-condition titles, recent vitals, and emergency contact when stored. Specific History is not included.'
          : 'Demonstration card. It is not an authorization to treat and not a full medical record.'}
      </DemoNotice>
      {!backend && !cnic && (
        <EmptyState title="No lookup yet" body="Run a CNIC lookup or a simulated QR scan first." />
      )}
      {backend && !card && !error && (
        <EmptyState title="No emergency summary yet" body="Consume a patient-issued emergency token first." />
      )}
      {loading && <p className="text-sm text-muted-foreground">{backend ? 'Opening the emergency card…' : 'Opening the demonstration card…'}</p>}
      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4" role="alert">
          <p className="font-medium">Lookup did not match</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Link to="/emergency/lookup" className="mt-3 inline-block text-sm text-primary">Try another lookup</Link>
        </div>
      )}
      {card && <EmergencyCardView card={card} large />}
    </div>
  );
}
