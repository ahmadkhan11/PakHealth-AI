import { useEffect, useState } from 'react';
import { Lock, Plus, ShieldCheck } from 'lucide-react';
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
import { Switch } from 'src/components/ui/switch';
import { Textarea } from 'src/components/ui/textarea';
import { useAuth, useAccessControl, useMedicalRecords } from 'src/context/pakhealth/hooks';
import type { MedicalRecord, Patient, RecordLayer, RecordType, VerificationStatus } from 'src/types/pakhealth';
import { formatDate, todayISO } from 'src/utils/pakhealth/format';
import { RECORD_TYPE_META, layerForType, typeLabel } from 'src/utils/pakhealth/labels';
import { DemoNotice, EmptyState, LayerBadge, VerifyBadge } from './chrome';
import { ExplainButton } from './ExplainButton';
import { isBackendMode } from 'src/config/env';
import { listDoctorDirectory, listMyConsents } from 'src/services/api/patientApi';
import type { ConsentListItem, DoctorDirectoryItem } from 'src/services/api/types';
import { errorMessage } from 'src/services/api/apiClient';

interface FormState {
  type: RecordType;
  date: string;
  diagnosis: string;
  doctorName: string;
  facility: string;
  description: string;
  verificationStatus: VerificationStatus;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  labName: string;
  labResult: string;
  labUnit: string;
  labRange: string;
  labAbnormal: boolean;
}

function blankForm(doctorName: string, type: RecordType): FormState {
  return {
    type,
    date: todayISO(),
    diagnosis: '',
    doctorName,
    facility: '',
    description: '',
    verificationStatus: 'pending',
    medicineName: '',
    dosage: '',
    frequency: '',
    duration: '',
    labName: '',
    labResult: '',
    labUnit: '',
    labRange: '',
    labAbnormal: false,
  };
}

function fromRecord(record: MedicalRecord): FormState {
  const medicine = record.medicines?.[0];
  const lab = record.labs?.[0];
  return {
    type: record.type,
    date: record.date,
    diagnosis: record.diagnosis,
    doctorName: record.doctorName,
    facility: record.facility,
    description: record.description,
    verificationStatus: record.verificationStatus,
    medicineName: medicine?.name ?? '',
    dosage: medicine?.dosage ?? '',
    frequency: medicine?.frequency ?? '',
    duration: medicine?.duration ?? '',
    labName: lab?.name ?? '',
    labResult: lab?.result ?? '',
    labUnit: lab?.unit ?? '',
    labRange: lab?.referenceRange ?? '',
    labAbnormal: lab?.abnormal ?? false,
  };
}

export function MedicalHistory({
  patient,
  audience,
  lockedLayer = 'all',
}: {
  patient: Patient;
  audience: 'patient' | 'doctor';
  lockedLayer?: RecordLayer | 'all';
}) {
  const { session, busy } = useAuth();
  const { access, setSpecificAccess, grantDoctorConsent, revokeDoctorConsent } = useAccessControl();
  const [doctorProfileId, setDoctorProfileId] = useState('');
  const [consentError, setConsentError] = useState('');
  const [directory, setDirectory] = useState<DoctorDirectoryItem[]>([]);
  const [consents, setConsents] = useState<ConsentListItem[]>([]);
  const { recordsFor, addRecord, updateRecord, verifyRecord } = useMedicalRecords();
  const specificAllowed = audience === 'patient' || access[patient.id] !== false;
  const [layer, setLayer] = useState<RecordLayer | 'all'>(lockedLayer);
  const [type, setType] = useState<RecordType | 'all'>('all');
  const [status, setStatus] = useState<VerificationStatus | 'all'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MedicalRecord | null>(null);
  const [form, setForm] = useState<FormState>(() => blankForm(session?.name ?? '', 'outpatient-visit'));
  const [formError, setFormError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<string | null>(null);

  const effectiveLayer: RecordLayer | 'all' = lockedLayer === 'all' ? layer : lockedLayer;
  useEffect(() => {
    if (!specificAllowed && layer === 'specific') setLayer('general');
  }, [specificAllowed, layer]);

  useEffect(() => {
    if (!isBackendMode() || audience !== 'patient') return;
    let live = true;
    void Promise.all([listDoctorDirectory(), listMyConsents()])
      .then(([doctors, rows]) => {
        if (!live) return;
        setDirectory(doctors);
        setConsents(rows);
        setDoctorProfileId((current) => current || doctors[0]?.profile_id || '');
      })
      .catch((error: unknown) => {
        if (live) setConsentError(errorMessage(error, 'Doctor directory or consent list could not be loaded.'));
      });
    return () => {
      live = false;
    };
  }, [audience]);

  useEffect(() => {
    if (specificAllowed || type === 'all') return;
    const meta = RECORD_TYPE_META.find((item) => item.value === type);
    if (meta?.layer === 'specific') setType('all');
  }, [specificAllowed, type]);

  const typeOptions = RECORD_TYPE_META.filter((item) => {
    if (effectiveLayer !== 'all' && item.layer !== effectiveLayer) return false;
    if (!specificAllowed && item.layer === 'specific') return false;
    return true;
  });

  const rows = recordsFor(patient.id)
    .filter((record) => (effectiveLayer === 'all' ? true : record.layer === effectiveLayer))
    .filter((record) => (type === 'all' ? true : record.type === type))
    .filter((record) => (status === 'all' ? true : record.verificationStatus === status))
    .filter((record) => (from ? record.date >= from : true))
    .filter((record) => (to ? record.date <= to : true))
    .filter((record) => {
      const haystack = `${record.diagnosis} ${record.doctorName} ${record.facility} ${record.description}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  function openCreate() {
    const first = typeOptions[0]?.value ?? 'outpatient-visit';
    setEditing(null);
    setForm({
      ...blankForm(session?.name ?? '', first),
      verificationStatus: audience === 'doctor' ? 'verified' : 'pending',
    });
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(record: MedicalRecord) {
    setEditing(record);
    setForm(fromRecord(record));
    setFormError('');
    setFormOpen(true);
  }

  async function saveForm() {
    if (!form.diagnosis.trim() || !form.doctorName.trim() || !form.facility.trim() || !form.description.trim() || !form.date) {
      setFormError('Date, diagnosis, doctor, facility and description are required.');
      return;
    }
    const medicines = form.type === 'prescription' && form.medicineName.trim()
      ? [{
        name: form.medicineName.trim(),
        dosage: form.dosage.trim(),
        frequency: form.frequency.trim(),
        duration: form.duration.trim(),
      }]
      : undefined;
    const labs = form.type === 'lab-report' && form.labName.trim()
      ? [{
        name: form.labName.trim(),
        result: form.labResult.trim(),
        unit: form.labUnit.trim(),
        referenceRange: form.labRange.trim(),
        abnormal: form.labAbnormal,
      }]
      : undefined;
    if (editing) {
      updateRecord(editing.id, {
        type: form.type,
        date: form.date,
        diagnosis: form.diagnosis.trim(),
        doctorName: form.doctorName.trim(),
        facility: form.facility.trim(),
        description: form.description.trim(),
        verificationStatus: form.verificationStatus,
        medicines,
        labs,
      });
    } else {
      const result = await addRecord({
        patientId: patient.id,
        type: form.type,
        date: form.date,
        diagnosis: form.diagnosis.trim(),
        doctorName: form.doctorName.trim(),
        facility: form.facility.trim(),
        description: form.description.trim(),
        verificationStatus: form.verificationStatus,
        medicines,
        labs,
        attachments: [{ name: 'Added in demo.txt', kind: 'note' }],
      });
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
    }
    setFormOpen(false);
  }

  const showRestrictedOnly = lockedLayer === 'specific' && !specificAllowed;

  return (
    <div className="space-y-4">
      {audience === 'patient' ? (
        isBackendMode() ? (
          <div className="rounded-xl border bg-card p-4 space-y-3">
            <div>
              <p className="font-medium">Grant Specific History to one doctor</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The backend stores consent per doctor. Choose a doctor from the directory. Access is enforced by the API, not only by this screen.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="doctor-profile-id">Doctor</Label>
              {directory.length > 0 ? (
                <NativeSelect id="doctor-profile-id" className="w-full" value={doctorProfileId} onChange={(event) => setDoctorProfileId(event.target.value)}>
                  {directory.map((item) => (
                    <NativeSelectOption key={item.profile_id} value={item.profile_id}>{item.full_name}</NativeSelectOption>
                  ))}
                </NativeSelect>
              ) : (
                <Input id="doctor-profile-id" value={doctorProfileId} onChange={(event) => setDoctorProfileId(event.target.value)} placeholder="Doctor profile UUID" />
              )}
            </div>
            {consents.length > 0 && (
              <ul className="space-y-1 text-sm">
                {consents.map((item) => (
                  <li key={item.doctor_id}>{item.doctor_name}: {item.status}</li>
                ))}
              </ul>
            )}
            {consentError && <p className="text-sm text-destructive">{consentError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy || !doctorProfileId.trim()}
                onClick={async () => {
                  setConsentError('');
                  const result = await grantDoctorConsent(doctorProfileId);
                  if (!result.ok) setConsentError(result.message);
                  else setConsents(await listMyConsents());
                }}
              >
                Grant access
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !doctorProfileId.trim()}
                onClick={async () => {
                  setConsentError('');
                  const result = await revokeDoctorConsent(doctorProfileId);
                  if (!result.ok) setConsentError(result.message);
                  else setConsents(await listMyConsents());
                }}
              >
                Revoke access
              </Button>
            </div>
          </div>
        ) : (
        <div className="rounded-xl border bg-card p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Allow doctors to view my Specific Medical History</p>
              <p className="mt-1 text-sm text-muted-foreground">
                You always see both layers. When this is off, doctors keep General History and hide Specific History.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="specific-access" className="text-sm text-muted-foreground">
                {access[patient.id] !== false ? 'Shared' : 'Hidden'}
              </Label>
              <Switch
                id="specific-access"
                checked={access[patient.id] !== false}
                onCheckedChange={(checked) => setSpecificAccess(patient.id, checked)}
              />
            </div>
          </div>
        </div>
        )
      ) : (
        <DemoNotice>
          {specificAllowed
            ? 'This patient has allowed Specific History. Both layers are visible.'
            : 'Specific Medical History is restricted. The patient has not allowed doctors to view that layer. General History remains available.'}
        </DemoNotice>
      )}

      {showRestrictedOnly ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <Lock className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">Specific History is hidden</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Ask the patient to restore Specific History access. Specific History stays off this screen.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            {lockedLayer === 'all' && (
              <div className="space-y-1">
                <Label htmlFor="layer-filter">Layer</Label>
                <NativeSelect id="layer-filter" className="w-full" value={layer} onChange={(event) => setLayer(event.target.value as RecordLayer | 'all')}>
                  <NativeSelectOption value="all">{specificAllowed ? 'General and specific' : 'General history'}</NativeSelectOption>
                  <NativeSelectOption value="general">General</NativeSelectOption>
                  {specificAllowed && <NativeSelectOption value="specific">Specific</NativeSelectOption>}
                </NativeSelect>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="type-filter">Record type</Label>
              <NativeSelect id="type-filter" className="w-full" value={type} onChange={(event) => setType(event.target.value as RecordType | 'all')}>
                <NativeSelectOption value="all">All types</NativeSelectOption>
                {typeOptions.map((item) => (
                  <NativeSelectOption key={item.value} value={item.value}>{item.label}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label htmlFor="status-filter">Verification</Label>
              <NativeSelect id="status-filter" className="w-full" value={status} onChange={(event) => setStatus(event.target.value as VerificationStatus | 'all')}>
                <NativeSelectOption value="all">Verified, pending, and rejected</NativeSelectOption>
                <NativeSelectOption value="verified">Verified</NativeSelectOption>
                <NativeSelectOption value="pending">Pending</NativeSelectOption>
                <NativeSelectOption value="rejected">Rejected</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label htmlFor="from-date">From</Label>
              <Input id="from-date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="to-date">To</Label>
              <Input id="to-date" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="history-search">Search</Label>
              <Input id="history-search" value={query} placeholder="Diagnosis, doctor, clinic" onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="button" onClick={openCreate}>
              <Plus />
              Add record
            </Button>
          </div>

          {rows.length === 0 ? (
            <EmptyState title="No records match" body="Change the filters or add a record to this history layer." />
          ) : (
            <ol className="space-y-3">
              {rows.map((record) => {
                const expanded = openId === record.id;
                const topic = record.type === 'prescription'
                  ? 'medicine' as const
                  : record.type === 'lab-report'
                    ? 'lab' as const
                    : record.type === 'cardiac'
                      ? 'cardiac' as const
                      : record.type === 'kidney'
                        ? 'kidney' as const
                        : record.type === 'dialysis'
                          ? 'dialysis' as const
                          : 'diagnosis' as const;
                return (
                  <li key={record.id} className="rounded-xl border bg-card p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{formatDate(record.date)}</p>
                        <p className="mt-1 font-medium">{record.diagnosis}</p>
                        <p className="text-sm text-muted-foreground">{record.doctorName} · {record.facility}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <LayerBadge layer={record.layer} />
                        <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs">{typeLabel(record.type)}</span>
                        <VerifyBadge status={record.verificationStatus} />
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => setOpenId(expanded ? null : record.id)}>
                        {expanded ? 'Hide details' : 'View details'}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => openEdit(record)}>Edit</Button>
                      {audience === 'doctor' && record.verificationStatus === 'pending' && (
                        <Button type="button" size="sm" onClick={() => setConfirmId(record.id)}>
                          <ShieldCheck />
                          Verify & Sign
                        </Button>
                      )}
                    </div>
                    {expanded && (
                      <div className="mt-3 space-y-3 border-t pt-3 text-sm">
                        <p>{record.description}</p>
                        {record.medicines && record.medicines.length > 0 && (
                          <ul className="space-y-1">
                            {record.medicines.map((item) => (
                              <li key={item.name}>{item.name} · {item.dosage} · {item.frequency} · {item.duration}</li>
                            ))}
                          </ul>
                        )}
                        {record.labs && record.labs.length > 0 && (
                          <ul className="space-y-1">
                            {record.labs.map((item) => (
                              <li key={item.name}>
                                {item.name}: {item.result} {item.unit} (range {item.referenceRange || '—'}) {item.abnormal ? '· outside range' : '· within range'}
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {record.attachments.map((item) => (
                            <Button key={item.name} type="button" size="sm" variant="outline" onClick={() => setAttachment(item.name)}>
                              {item.name}
                            </Button>
                          ))}
                        </div>
                        {record.verifiedBy && (
                          <p className="text-xs text-muted-foreground">Signed by {record.verifiedBy} on {formatDate(record.verifiedAt ?? '')}</p>
                        )}
                        <ExplainButton
                          topic={topic}
                          context={{
                            medicine: record.medicines?.[0]?.name,
                            diagnosis: record.diagnosis,
                            current: record.labs?.[0]?.result,
                          }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit medical record' : 'Add medical record'}</DialogTitle>
            <DialogDescription>
              {isBackendMode() ? 'This record is saved to the live chart.' : 'This stays in the browser demo.'} Layer is chosen from the record type: {layerForType(form.type) === 'general' ? 'General History' : 'Specific History'}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="record-type">Record type</Label>
                <NativeSelect id="record-type" className="w-full" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as RecordType })}>
                  {typeOptions.map((item) => (
                    <NativeSelectOption key={item.value} value={item.value}>{item.label}</NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="record-date">Date</Label>
                <Input id="record-date" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="record-diagnosis">Diagnosis</Label>
              <Input id="record-diagnosis" value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="record-doctor">Doctor</Label>
                <Input id="record-doctor" value={form.doctorName} onChange={(event) => setForm({ ...form, doctorName: event.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="record-facility">Hospital or clinic</Label>
                <Input id="record-facility" value={form.facility} onChange={(event) => setForm({ ...form, facility: event.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="record-description">Description</Label>
              <Textarea
                id="record-description"
                value={form.description}
                placeholder={form.type === 'blood-pressure' ? 'Include the reading, for example 146/92 mmHg.' : isBackendMode() ? 'Clinical note for this chart.' : 'Clinical note for the demo chart.'}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
            {audience === 'doctor' && (
              <div className="space-y-1">
                <Label htmlFor="record-status">Verification</Label>
                <NativeSelect
                  id="record-status"
                  className="w-full"
                  value={form.verificationStatus}
                  onChange={(event) => setForm({ ...form, verificationStatus: event.target.value as VerificationStatus })}
                >
                  <NativeSelectOption value="pending">Pending</NativeSelectOption>
                  <NativeSelectOption value="verified">Verified</NativeSelectOption>
                </NativeSelect>
              </div>
            )}
            {form.type === 'prescription' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="med-name">Medicine</Label>
                  <Input id="med-name" value={form.medicineName} onChange={(event) => setForm({ ...form, medicineName: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="med-dose">Dosage</Label>
                  <Input id="med-dose" value={form.dosage} onChange={(event) => setForm({ ...form, dosage: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="med-freq">Frequency</Label>
                  <Input id="med-freq" value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="med-dur">Duration</Label>
                  <Input id="med-dur" value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} />
                </div>
              </div>
            )}
            {form.type === 'lab-report' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="lab-name">Test name</Label>
                  <Input id="lab-name" value={form.labName} onChange={(event) => setForm({ ...form, labName: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lab-result">Result</Label>
                  <Input id="lab-result" value={form.labResult} onChange={(event) => setForm({ ...form, labResult: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lab-unit">Unit</Label>
                  <Input id="lab-unit" value={form.labUnit} onChange={(event) => setForm({ ...form, labUnit: event.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lab-range">Reference range</Label>
                  <Input id="lab-range" value={form.labRange} onChange={(event) => setForm({ ...form, labRange: event.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <Checkbox checked={form.labAbnormal} onCheckedChange={(checked) => setForm({ ...form, labAbnormal: checked === true })} />
                  Mark result outside the reference range
                </label>
              </div>
            )}
            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="button" onClick={saveForm} disabled={busy}>{busy ? 'Saving…' : 'Save record'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirmId)} onOpenChange={(open) => !open && setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verify and sign this record?</DialogTitle>
            <DialogDescription>
              The entry will be marked doctor-verified, added to the signed timeline, and checked against the safety rules.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmId(null)}>Cancel</Button>
            <Button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (!confirmId) return;
                const result = await verifyRecord(confirmId);
                if (!result.ok) toast.error(result.message);
                setConfirmId(null);
              }}
            >
              {busy ? 'Signing…' : 'Confirm signature'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(attachment)} onOpenChange={(open) => !open && setAttachment(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{attachment}</DialogTitle>
            <DialogDescription>
              This is a dummy attachment name on the demonstration chart. No real clinical file is stored.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setAttachment(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
