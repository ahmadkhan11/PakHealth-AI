import { useMemo, useState } from 'react';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { ExplainButton } from 'src/components/pakhealth/ExplainButton';
import { DemoNotice, EmptyState, PageHeader, SeverityBadge } from 'src/components/pakhealth/chrome';
import { useAccessControl, useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import type { ScenarioId, Severity } from 'src/types/pakhealth';
import { formatDateTime } from 'src/utils/pakhealth/format';
import { alertHiddenFromDoctor } from 'src/utils/pakhealth/privacy';
import { scenarioTitle } from 'src/services/pakhealth/mockSafetyService';
import { isBackendMode } from 'src/config/env';

const SCENARIOS: ScenarioId[] = ['allergy', 'kidney', 'hba1c', 'interaction'];

export default function SafetyPage() {
  const { busy } = useAuth();
  const { patients } = usePatient();
  const { access } = useAccessControl();
  const { alerts, reviewAlert, runScenario } = useMedicalRecords();
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'open' | 'reviewed'>('all');
  const [patientId, setPatientId] = useState('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState<ScenarioId | null>(null);
  const backend = isBackendMode();

  const rows = useMemo(() => alerts.filter((item) => {
    const patient = patients.find((person) => person.id === item.patientId);
    if (patient && alertHiddenFromDoctor(patient, item, access[patient.id] !== false)) return false;
    if (severity !== 'all' && item.severity !== severity) return false;
    if (status !== 'all' && item.status !== status) return false;
    if (patientId !== 'all' && item.patientId !== patientId) return false;
    const haystack = `${item.title} ${item.history} ${item.explanation} ${patient?.name ?? ''}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  }), [alerts, severity, status, patientId, query, patients, access]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Clinical safety"
        title={backend ? 'Demonstration safety rules' : 'Demonstration guardrails'}
        description={backend
          ? 'Backend mode evaluates versioned demonstration rules on the authorized chart. These alerts are not clinically validated decision support.'
          : 'These checks use a short list of dummy rules. They are not clinically validated and must not be used for treatment.'}
      />
      <DemoNotice>
        {backend
          ? 'The four demonstration rules run on the backend and stay separate from Gemini. Open a consented patient chart first. Scripted demo records are not injected in backend mode.'
          : 'Allergy, kidney, HbA1c and interaction examples below are scripted. A new prescription or lab result also runs the same checker.'}
      </DemoNotice>
      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((item) => (
          <Button
            key={item}
            type="button"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setError('');
              setRunning(item);
              const result = await runScenario(item);
              setRunning(null);
              if (!result.ok) setError(result.message);
            }}
          >
            {running === item ? 'Running…' : backend ? `Evaluate ${scenarioTitle(item)}` : `Run ${scenarioTitle(item)}`}
          </Button>
        ))}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-3 md:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="sev">Severity</Label>
          <NativeSelect id="sev" className="w-full" value={severity} onChange={(event) => setSeverity(event.target.value as Severity | 'all')}>
            <NativeSelectOption value="all">All</NativeSelectOption>
            <NativeSelectOption value="critical">Critical</NativeSelectOption>
            <NativeSelectOption value="high">High</NativeSelectOption>
            <NativeSelectOption value="moderate">Moderate</NativeSelectOption>
            <NativeSelectOption value="informational">Informational</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="alert-status">History</Label>
          <NativeSelect id="alert-status" className="w-full" value={status} onChange={(event) => setStatus(event.target.value as 'all' | 'open' | 'reviewed')}>
            <NativeSelectOption value="all">Open and reviewed</NativeSelectOption>
            <NativeSelectOption value="open">Open</NativeSelectOption>
            <NativeSelectOption value="reviewed">Reviewed</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="alert-patient">Patient</Label>
          <NativeSelect id="alert-patient" className="w-full" value={patientId} onChange={(event) => setPatientId(event.target.value)}>
            <NativeSelectOption value="all">All patients</NativeSelectOption>
            {patients.map((item) => <NativeSelectOption key={item.id} value={item.id}>{item.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="alert-search">Search</Label>
          <Input id="alert-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title or patient" />
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No alerts in this view" body={backend ? 'Clear a filter or evaluate the backend demonstration rules for the open patient chart.' : 'Clear a filter or run one of the four demonstration scenarios.'} />
      ) : (
        <div className="space-y-3">
          {rows.map((item) => {
            const patient = patients.find((person) => person.id === item.patientId);
            return (
              <article key={item.id} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={item.severity} />
                      <span className="text-xs uppercase text-muted-foreground">{item.status}</span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold">{item.title}</h2>
                    <p className="text-sm text-muted-foreground">{patient?.name ?? 'Unknown patient'} · {formatDateTime(item.createdAt)}</p>
                  </div>
                  {item.status === 'open' && (
                    <Button type="button" variant="outline" onClick={() => reviewAlert(item.id)}>Mark reviewed</Button>
                  )}
                </div>
                <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
                  <div><dt className="text-xs text-muted-foreground">Relevant history</dt><dd>{item.history}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Trigger</dt><dd>{item.trigger}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Explanation</dt><dd>{item.explanation}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Suggested demo review</dt><dd>{item.action}</dd></div>
                </dl>
                <div className="mt-3">
                  <ExplainButton topic="warning" context={{ warning: item.title }} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
