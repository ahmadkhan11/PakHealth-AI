import { Copy, RefreshCw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from 'src/components/ui/button';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { ExplainButton } from 'src/components/pakhealth/ExplainButton';
import { DemoNotice, EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { useAccessControl, useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { briefToText } from 'src/services/pakhealth/mockDoctorBriefService';
import { copyText } from 'src/utils/pakhealth/clipboard';
import { escapeHtml, formatDateTime } from 'src/utils/pakhealth/format';
import { briefHiddenFromDoctor } from 'src/utils/pakhealth/privacy';
import { printHtmlDocument } from 'src/utils/pakhealth/print';
import { isBackendMode } from 'src/config/env';

export default function BriefPage() {
  const { busy, settings } = useAuth();
  const { patients, activePatient, selectPatient } = usePatient();
  const { access } = useAccessControl();
  const { briefs, generateBrief } = useMedicalRecords();
  const stored = activePatient ? briefs[activePatient.id] : undefined;
  const brief = activePatient && stored && !briefHiddenFromDoctor(activePatient, stored, access[activePatient.id] !== false)
    ? stored
    : undefined;
  const withheld = Boolean(stored && !brief);
  const backend = isBackendMode();

  function exportPdf() {
    if (!brief || !activePatient) return;
    if (!settings.pdfExport) {
      toast.message('Turn on PDF export in Settings to open the print dialog.');
      return;
    }
    printHtmlDocument(`${activePatient.name} doctor brief`, `
      <h1>30-second doctor brief</h1>
      <p class="muted">${escapeHtml(activePatient.name)} · generated ${escapeHtml(formatDateTime(brief.generatedAt))}</p>
      <h2>Patient overview</h2><p>${escapeHtml(brief.overview)}</p>
      <h2>Important medical history</h2><p>${escapeHtml(brief.history)}</p>
      <h2>Current risks and follow-up</h2><p>${escapeHtml(brief.risks)}</p>
      <h2>Summary</h2>
      <ul>${brief.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
    `);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="30-second doctor brief"
        title="A template summary for the visit"
        description={backend
          ? 'POST /api/ai/summarize-history is limited to the signed-in patient. This doctor screen cannot call that endpoint.'
          : 'Generate fills a fixed three-part template with this chart\'s dummy data. Regenerate cycles the wording. Nothing is sent to an AI service.'}
        actions={activePatient && (
          <div className="space-y-1">
            <Label htmlFor="brief-patient" className="sr-only">Patient</Label>
            <NativeSelect id="brief-patient" value={activePatient.id} onChange={(event) => selectPatient(event.target.value)}>
              {patients.map((item) => <NativeSelectOption key={item.id} value={item.id}>{item.name}</NativeSelectOption>)}
            </NativeSelect>
          </div>
        )}
      />
      <DemoNotice>
        {backend
          ? 'Doctor brief generation is blocked in backend mode because the summarisation API is patient-only and does not load records by patient ID.'
          : 'Simulated clinical summary. Not a diagnosis and not a substitute for reading the chart.'}
      </DemoNotice>
      {!activePatient ? (
        <EmptyState title="Select a patient" body="The doctor demo needs a chart before it can fill the brief." />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void generateBrief(activePatient.id)}>
              <Sparkles />
              {busy ? 'Generating…' : 'Generate brief'}
            </Button>
            {brief && (
              <>
                <Button type="button" variant="outline" disabled={busy} onClick={() => void generateBrief(activePatient.id)}>
                  <RefreshCw />
                  Regenerate
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    const copied = await copyText(briefToText(brief));
                    if (copied) toast.success('Summary copied');
                    else toast.error('The browser blocked copying. Select the summary and copy it manually.');
                  }}
                >
                  <Copy />
                  Copy summary
                </Button>
                {settings.pdfExport && (
                  <Button type="button" variant="outline" onClick={exportPdf}>Export PDF</Button>
                )}
              </>
            )}
          </div>
          {!brief ? (
            <EmptyState
              title={withheld ? 'Saved brief hidden' : 'No brief yet'}
              body={withheld
                ? 'That summary included Specific History. Generate it again to use General History only.'
                : 'Generate a three-bullet summary from the selected dummy chart.'}
            />
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">Last generated {formatDateTime(brief.generatedAt)}</p>
              <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                  <CardHeader><CardTitle>1. Patient overview</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-relaxed">{brief.overview}</CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>2. Important medical history</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-relaxed">{brief.history}</CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle>3. Current risks and follow-up</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-relaxed">{brief.risks}</CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader><CardTitle>Three-bullet summary</CardTitle></CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-2 pl-5 text-sm">
                    {brief.bullets.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                  <div className="mt-4">
                    <ExplainButton topic="follow-up" />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
