import { useEffect, useMemo, useState } from 'react';
import { ScannerWorkspace } from 'src/components/pakhealth/ScannerWorkspace';
import { DemoNotice, EmptyState, PageHeader, VerifyBadge } from 'src/components/pakhealth/chrome';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { isBackendMode } from 'src/config/env';
import { useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { getMedicalRecord } from 'src/services/api/medicalRecordsApi';
import { errorMessage } from 'src/services/api/apiClient';
import { mapMedicalRecord } from 'src/services/api/adapters';
import { formatDate } from 'src/utils/pakhealth/format';
import { layerLabel } from 'src/utils/pakhealth/labels';

export default function VerifyPage() {
  const backend = isBackendMode();
  const { busy } = useAuth();
  const { patients } = usePatient();
  const { records, verifyRecord, rejectRecord } = useMedicalRecords();
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<ReturnType<typeof mapMedicalRecord> | null>(null);

  const pending = useMemo(
    () => records.filter((item) => item.verificationStatus === 'pending'),
    [records],
  );

  useEffect(() => {
    if (!backend || !selectedId) {
      setDetail(null);
      return;
    }
    let live = true;
    void getMedicalRecord(selectedId)
      .then((row) => {
        if (live) setDetail(mapMedicalRecord(row));
      })
      .catch((err: unknown) => {
        if (live) setError(errorMessage(err, 'The pending record could not be loaded.'));
      });
    return () => {
      live = false;
    };
  }, [backend, selectedId]);

  if (!backend) {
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

  const selected = detail ?? pending.find((item) => item.id === selectedId) ?? null;
  const patientName = selected ? patients.find((item) => item.id === selected.patientId)?.name : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Prescription verification"
        title="Pending record review"
        description="Patient confirmation is not doctor verification. Review extracted details, then verify or reject through the backend."
      />
      <DemoNotice>
        Specific History pending records require active consent. A doctor cannot verify a record they created, and already verified or rejected records cannot be reviewed again.
      </DemoNotice>
      {pending.length === 0 ? (
        <EmptyState title="No pending records" body="Open a consented patient chart or wait for a patient-confirmed report. The queue lists pending records the API authorizes this doctor to see." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,18rem)_1fr]">
          <div className="space-y-2">
            {pending.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`w-full rounded-xl border bg-card p-3 text-left ${selectedId === item.id ? 'border-primary' : ''}`}
                onClick={() => {
                  setError('');
                  setSelectedId(item.id);
                }}
              >
                <p className="font-medium">{item.diagnosis}</p>
                <p className="text-xs text-muted-foreground">{formatDate(item.date)} · {layerLabel(item.layer)}</p>
                <div className="mt-2"><VerifyBadge status={item.verificationStatus} /></div>
              </button>
            ))}
          </div>
          <div className="rounded-xl border bg-card p-4 space-y-3">
            {!selected ? (
              <EmptyState title="Choose a pending record" body="Select a record to inspect extracted details before verifying or rejecting." />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{selected.diagnosis}</h2>
                  <VerifyBadge status={selected.verificationStatus} />
                </div>
                <p className="text-sm text-muted-foreground">{patientName ?? selected.patientId} · {formatDate(selected.date)}</p>
                <p className="text-sm">{selected.description || 'No description was stored.'}</p>
                {selected.medicines && selected.medicines.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {selected.medicines.map((item) => (
                      <li key={item.name}>{item.name} · {item.dosage} · {item.frequency} · {item.duration}</li>
                    ))}
                  </ul>
                )}
                {selected.labs && selected.labs.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {selected.labs.map((item) => (
                      <li key={item.name}>{item.name}: {item.result} {item.unit} {item.referenceRange}</li>
                    ))}
                  </ul>
                )}
                <div className="space-y-1">
                  <Label htmlFor="reject-reason">Rejection reason</Label>
                  <Input id="reject-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional reason" />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setError('');
                      const result = await verifyRecord(selected.id);
                      if (!result.ok) setError(result.message);
                    }}
                  >
                    Verify record
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={async () => {
                      setError('');
                      const result = await rejectRecord(selected.id, reason.trim() || undefined);
                      if (!result.ok) setError(result.message);
                    }}
                  >
                    Reject record
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
