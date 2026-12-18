import { ExplainButton } from 'src/components/pakhealth/ExplainButton';
import { EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { VitalsCharts } from 'src/components/pakhealth/VitalsCharts';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';

export default function InsightsPage() {
  const { activePatient } = usePatient();
  const { alerts } = useMedicalRecords();
  if (!activePatient) return <EmptyState title="No chart" body="Insights appear after a patient chart is open." />;
  const hba = [...activePatient.vitals.hba1c].sort((a, b) => a.date.localeCompare(b.date));
  const previous = hba.length > 1 ? hba[hba.length - 2] : undefined;
  const current = hba.length ? hba[hba.length - 1] : undefined;
  const open = alerts.filter((item) => item.patientId === activePatient.id && item.status === 'open');

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Health insights"
        title="Trends written in plain language"
        description="Charts use the dummy vital logs. Roman Urdu explanations are predefined templates."
      />
      <VitalsCharts patient={activePatient} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Sugar trend</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {previous && current
                ? `HbA1c moved from ${previous.value}% on the earlier log to ${current.value}% on the latest log.`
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
            <p className="text-sm text-muted-foreground">The latest clinic readings sit above a typical home target in this dummy series. That is a prompt to talk with a doctor, not a diagnosis.</p>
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
            {open.length === 0 && <p className="text-sm text-muted-foreground">No open demonstration warning is attached.</p>}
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
