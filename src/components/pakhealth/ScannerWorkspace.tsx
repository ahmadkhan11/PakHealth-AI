import { useEffect, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { Textarea } from 'src/components/ui/textarea';
import { useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import type { DocType, LabValue, ScanDraft } from 'src/types/pakhealth';
import { formatDateTime } from 'src/utils/pakhealth/format';
import { docTypeLabel } from 'src/utils/pakhealth/labels';
import { DemoNotice, EmptyState, VerifyBadge } from './chrome';
import { isBackendMode } from 'src/config/env';

function Preview({ draft }: { draft: ScanDraft }) {
  if (draft.dataUrl && draft.mime.startsWith('image/')) {
    return <img src={draft.dataUrl} alt="Uploaded document preview" className="max-h-80 w-full rounded-lg border bg-muted object-contain" />;
  }
  if (draft.dataUrl && draft.mime === 'application/pdf') {
    return <iframe title={draft.fileName} src={draft.dataUrl} className="h-80 w-full rounded-lg border bg-background" />;
  }
  return (
    <div className="rounded-lg border border-dashed bg-muted/40 p-4">
      <p className="text-sm font-medium">{draft.fileName}</p>
      <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-muted-foreground">
        {draft.docType === 'lab-report'
          ? draft.labs.map((item) => `${item.name}: ${item.result} ${item.unit}`).join('\n')
          : `Diagnosis: ${draft.diagnosis}\n${draft.medicineName} ${draft.dosage}\n${draft.frequency} for ${draft.duration}\n${draft.doctorName}`}
      </pre>
      <p className="mt-3 text-xs text-muted-foreground">Seeded demo preview. Upload a JPG, PNG, or PDF to replace it for this session.</p>
    </div>
  );
}

export function ScannerWorkspace({ mode }: { mode: 'patient' | 'doctor' }) {
  const { session, busy } = useAuth();
  const { patients, activePatient, selectPatient } = usePatient();
  const { drafts, uploadDraft, verifyDraft, confirmDraft } = useMedicalRecords();
  const backend = isBackendMode();
  const patientId = mode === 'patient' ? session?.patientId ?? '' : activePatient?.id ?? '';
  const [docType, setDocType] = useState<DocType>('prescription');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [form, setForm] = useState<ScanDraft | null>(null);
  const [extracting, setExtracting] = useState(false);

  const visible = useMemo(
    () => drafts.filter((item) => (mode === 'patient' ? item.patientId === patientId : true)),
    [drafts, mode, patientId],
  );
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    setForm(selected ? { ...selected, labs: selected.labs.map((item) => ({ ...item })) } : null);
  }, [selected]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    maxSize: backend ? 15_000_000 : 2_000_000,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'application/pdf': ['.pdf'],
    },
    onDrop: async (accepted, rejected) => {
      setError('');
      if (rejected.length > 0) {
        setError(backend ? 'Use a JPG, JPEG, PNG, WebP, or PDF file under 15 MB.' : 'Use a JPG, JPEG, PNG, or PDF file under 2 MB.');
        return;
      }
      const file = accepted[0];
      if (!file || !patientId) return;
      setExtracting(true);
      try {
        const result = await uploadDraft({ patientId, docType, file });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setSelectedId(result.data.id);
      } finally {
        setExtracting(false);
      }
    },
  });

  function updateLab(index: number, patch: Partial<LabValue>) {
    if (!form) return;
    setForm({
      ...form,
      labs: form.labs.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    });
  }

  return (
    <div className="space-y-4">
      <DemoNotice>
        {backend
          ? 'Backend extraction uses Gemini for designated synthetic demo accounts only. Do not upload real identifiable patient documents. Patient confirmation saves a pending record. Doctor verification is a separate step.'
          : 'Simulated extraction only. PakHealth does not read handwriting or run OCR. Results below are predefined dummy fields chosen from the document type and file name.'}
      </DemoNotice>
      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          {mode === 'doctor' && (
            <div className="space-y-1">
              <Label htmlFor="scan-patient">Patient</Label>
              <NativeSelect
                id="scan-patient"
                className="w-full"
                value={patientId}
                onChange={(event) => selectPatient(event.target.value)}
              >
                {patients.map((item) => (
                  <NativeSelectOption key={item.id} value={item.id}>{item.name}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="doc-type">Document type</Label>
            <NativeSelect id="doc-type" className="w-full" value={docType} onChange={(event) => setDocType(event.target.value as DocType)}>
              <NativeSelectOption value="prescription">Handwritten prescription</NativeSelectOption>
              <NativeSelectOption value="lab-report">Lab report</NativeSelectOption>
              <NativeSelectOption value="medical-document">Medical document</NativeSelectOption>
            </NativeSelect>
          </div>
          <div
            {...getRootProps()}
            className="cursor-pointer rounded-xl border border-dashed bg-card px-4 py-8 text-center"
          >
            <input {...getInputProps()} aria-label="Upload a medical document" />
            <Upload className="mx-auto size-6 text-primary" />
            <p className="mt-2 text-sm font-medium">{isDragActive ? 'Drop the file' : backend ? 'Upload JPG, PNG, WebP, or PDF' : 'Upload JPG, PNG, or PDF'}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {extracting
                ? (backend ? 'Sending the document to the backend…' : 'Simulating extraction…')
                : backend
                  ? 'The backend checks file type, signature, and a 15 MB limit. Drafts expire after 30 minutes. Original files are not stored.'
                  : 'File names with ibuprofen, aspirin, metformin, or cbc pick those demo results. Other prescriptions extract amoxicillin.'}
            </p>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="space-y-2">
            {visible.length === 0 && <EmptyState title="No documents yet" body={backend ? 'Upload a synthetic document to create an extraction draft.' : 'Upload a file to create a simulated extraction.'} />}
            {visible.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left ${selected?.id === item.id ? 'border-primary bg-primary/5' : 'bg-card'}`}
              >
                <p className="text-sm font-medium">{item.fileName}</p>
                <p className="text-xs text-muted-foreground">{docTypeLabel(item.docType)} · {formatDateTime(item.createdAt)}</p>
                <div className="mt-1"><VerifyBadge status={item.status === 'verified' ? 'verified' : 'pending'} /></div>
                {item.status === 'confirmed' && <p className="mt-1 text-xs text-muted-foreground">Patient confirmed · pending doctor verification</p>}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          {!form || !selected ? (
            <EmptyState title="Select a document" body="The preview and extracted fields appear here." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <p className="text-sm font-medium">Original document</p>
                <Preview draft={selected} />
              </div>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">Extracted information</p>
                  <VerifyBadge status={form.status === 'verified' ? 'verified' : 'pending'} />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{form.simulated ? `Simulated confidence ${form.confidence}%` : 'Backend extraction draft'}</span>
                    <span>{form.simulated ? 'Not a real OCR score' : (form.draftExpiresAt ? `Expires ${form.draftExpiresAt}` : 'Review required')}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${form.confidence}%` }} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ex-diagnosis">Diagnosis</Label>
                  <Input id="ex-diagnosis" value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ex-doctor">Doctor name</Label>
                  <Input id="ex-doctor" value={form.doctorName} onChange={(event) => setForm({ ...form, doctorName: event.target.value })} />
                </div>
                {form.docType !== 'lab-report' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="ex-med">Medicine name</Label>
                      <Input id="ex-med" value={form.medicineName} onChange={(event) => setForm({ ...form, medicineName: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ex-dose">Dosage</Label>
                      <Input id="ex-dose" value={form.dosage} onChange={(event) => setForm({ ...form, dosage: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ex-freq">Frequency</Label>
                      <Input id="ex-freq" value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="ex-dur">Duration</Label>
                      <Input id="ex-dur" value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} />
                    </div>
                  </div>
                )}
                {form.docType === 'lab-report' && form.labs.map((lab, index) => (
                  <div key={`${lab.name}-${index}`} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`lab-name-${index}`}>Test name</Label>
                      <Input id={`lab-name-${index}`} value={lab.name} onChange={(event) => updateLab(index, { name: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`lab-result-${index}`}>Result</Label>
                      <Input id={`lab-result-${index}`} value={lab.result} onChange={(event) => updateLab(index, { result: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`lab-unit-${index}`}>Unit</Label>
                      <Input id={`lab-unit-${index}`} value={lab.unit} onChange={(event) => updateLab(index, { unit: event.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`lab-range-${index}`}>Reference range</Label>
                      <Input id={`lab-range-${index}`} value={lab.referenceRange} onChange={(event) => updateLab(index, { referenceRange: event.target.value })} />
                    </div>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                      <Checkbox checked={lab.abnormal} onCheckedChange={(checked) => updateLab(index, { abnormal: checked === true })} />
                      Abnormal status
                    </label>
                  </div>
                ))}
                <div className="space-y-1">
                  <Label htmlFor="ex-notes">Notes</Label>
                  <Textarea id="ex-notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
                </div>
                {backend && mode === 'patient' ? (
                  <Button
                    type="button"
                    disabled={busy || form.status !== 'extracted'}
                    onClick={async () => {
                      const result = await confirmDraft(form.id, form);
                      if (!result.ok) toast.error(result.message);
                    }}
                  >
                    {form.status === 'confirmed' ? 'Saved as pending verification' : 'Confirm extracted report'}
                  </Button>
                ) : mode === 'doctor' ? (
                  <Button type="button" disabled={busy || form.status === 'verified' || backend} onClick={() => setConfirming(true)}>
                    <ShieldCheck />
                    {backend ? 'Use record verification by ID' : form.status === 'verified' ? 'Already verified' : 'Verify & Sign'}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {form.status === 'verified'
                      ? 'A doctor has verified this document in the demo.'
                      : 'Pending doctor verification. Switch to the doctor demo to sign it.'}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify and sign this extraction?</DialogTitle>
            <DialogDescription>
              The edited fields will be marked doctor-verified, copied onto the patient timeline, and checked by the demonstration safety rules.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              type="button"
              disabled={busy || !form}
              onClick={async () => {
                if (!form) return;
                const result = await verifyDraft(form.id, form);
                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }
                setConfirming(false);
              }}
            >
              {busy ? 'Signing…' : 'Confirm signature'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
