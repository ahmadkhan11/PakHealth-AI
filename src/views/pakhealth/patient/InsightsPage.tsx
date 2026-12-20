import { ExplainButton } from 'src/components/pakhealth/ExplainButton';
import { EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { VitalsCharts } from 'src/components/pakhealth/VitalsCharts';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { isBackendMode } from 'src/config/env';
import { Button } from 'src/components/ui/button';
import { useState } from 'react';
import { getMyCareGuide, type CareGuide } from 'src/services/api/careGuideApi';
import { errorMessage } from 'src/services/api/apiClient';
import { CareGuideCards } from 'src/components/pakhealth/CareGuideCards';

export default function InsightsPage() {
  const { busy } = useAuth();
  const { activePatient } = usePatient();
  const { alerts, runBackendAlerts, generateBrief, briefs } = useMedicalRecords();
  const backend = isBackendMode();
  const [alertError, setAlertError] = useState('');
  const [guide, setGuide] = useState<CareGuide | null>(null);
  const [guideBusy, setGuideBusy] = useState(false);
  const brief = activePatient ? briefs[activePatient.id] : undefined;
  if (!activePatient) return <EmptyState title={backend && busy ? 'Loading chart' : 'No chart'} body={backend && busy ? 'Opening the live patient chart.' : 'Insights appear after a patient chart is open.'} />;
  const hba = [...activePatient.vitals.hba1c].sort((a, b) => a.date.localeCompare(b.date));
  const previous = hba.length > 1 ? hba[hba.length - 2] : undefined;
  const current = hba.length ? hba[hba.length - 1] : undefined;
  const open = alerts.filter((item) => item.patientId === activePatient.id && item.status === 'open');

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Health insights"
        title="Trends written in plain language"
        description={backend
          ? 'Review live chart trends, then ask AI for recovery habits and exercise ideas based on documented conditions.'
          : 'Charts use the dummy vital logs. Roman Urdu explanations are predefined templates.'}
      />
      {backend && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              setAlertError('');
              const result = await runBackendAlerts();
              if (!result.ok) setAlertError(result.message);
            }}
          >
            Check laboratory indicators
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              setAlertError('');
              const result = await generateBrief(activePatient.id);
              if (!result.ok) setAlertError(result.message);
            }}
          >
            Summarize my history
          </Button>
          <Button
            type="button"
            disabled={guideBusy}
            onClick={async () => {
              setAlertError('');
              setGuideBusy(true);
              try {
                const response = await getMyCareGuide();
                setGuide(response.data);
              } catch (error) {
                setAlertError(errorMessage(error, 'Recovery guidance could not be generated.'));
              } finally {
                setGuideBusy(false);
              }
            }}
          >
            {guideBusy ? 'Preparing guidance…' : 'Recovery and exercise guide'}
          </Button>
        </div>
      )}
      {backend && guide && <CareGuideCards guide={guide} audience="patient" />}
      {alertError && <p className="text-sm text-destructive">{alertError}</p>}
      {backend && brief && (
        <Card>
          <CardHeader><CardTitle>History summary</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{brief.overview}</p>
            <p className="text-muted-foreground">{brief.history}</p>
          </CardContent>
        </Card>
      )}
      <VitalsCharts patient={activePatient} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Sugar trend</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {previous && current
                ? `HbA1c moved from ${previous.value}% on the earlier log to ${current.value}% on the latest log.`
                : current
                  ? `Latest HbA1c is ${current.value}%.`
                  : 'Not enough HbA1c points are stored yet.'}
            </p>
            <div className="mt-3">
              <ExplainButton topic="hba1c" context={{ prev: previous ? String(previous.value) : undefined, current: current ? String(current.value) : undefined }} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Blood pressure</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{backend ? 'Review the latest blood-pressure readings with your clinician. This is not a diagnosis.' : 'The latest clinic readings sit above a typical home target in this dummy series. That is a prompt to talk with a doctor, not a diagnosis.'}</p>
            <div className="mt-3"><ExplainButton topic="hypertension" /></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Kidney and dialysis</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{activePatient.dialysisActive ?? 'No active dialysis condition is on this chart.'}</p>
            <ExplainButton topic="dialysis" />
            <ExplainButton topic="kidney" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Follow-up and warnings</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {open.length === 0 && <p className="text-sm text-muted-foreground">{backend ? 'No open warning is attached.' : 'No open demonstration warning is attached.'}</p>}
            {open.slice(0, 3).map((item) => (
              <p key={item.id} className="text-sm">{item.title}</p>
            ))}
            <ExplainButton topic="warning" context={{ warning: open[0]?.title ?? 'koi naya note' }} />
            <ExplainButton topic="follow-up" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
