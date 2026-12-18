import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { DemoNotice } from 'src/components/pakhealth/chrome';
import { useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { cnicFromPayload, emergencyPayload, lookupEmergencyPatient } from 'src/services/pakhealth/mockEmergencyService';
import { DEMO_CNIC } from 'src/utils/pakhealth/labels';

export function EmergencyLookupForm({ large = false }: { large?: boolean }) {
  const navigate = useNavigate();
  const { patients } = usePatient();
  const { setLastLookup } = useMedicalRecords();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function search(raw: string) {
    setError('');
    setLoading(true);
    const result = await lookupEmergencyPatient(cnicFromPayload(raw), patients);
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLastLookup(result.patient.cnic);
    navigate(`/emergency/card?cnic=${encodeURIComponent(result.patient.cnic)}`);
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void search(value);
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="cnic" className={large ? 'text-base' : undefined}>Dummy CNIC or QR payload</Label>
        <Input
          id="cnic"
          value={value}
          placeholder={DEMO_CNIC}
          className={large ? 'h-12 text-lg' : undefined}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={loading}>{loading ? 'Searching demo records…' : 'Look up'}</Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          disabled={loading}
          onClick={() => {
            const payload = emergencyPayload(DEMO_CNIC);
            setValue(payload);
            void search(payload);
          }}
        >
          Simulate QR scan
        </Button>
      </div>
      <DemoNotice>
        Demonstration only. This lookup does not authorize emergency access and does not connect to NADRA or a hospital.
      </DemoNotice>
    </form>
  );
}
