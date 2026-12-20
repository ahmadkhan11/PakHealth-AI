import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import type { CareGuide } from 'src/services/api/careGuideApi';

export function CareGuideCards({
  guide,
  audience,
}: {
  guide: CareGuide;
  audience: 'patient' | 'doctor';
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Documented conditions</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {guide.conditions.length === 0 && <p className="text-muted-foreground">No condition name is stored on the verified chart yet.</p>}
          {guide.conditions.map((item) => <p key={item}>{item}</p>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Recovery notes</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {guide.recovery_notes.map((item) => <p key={item}>{item}</p>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Exercise and activity</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {guide.exercise_plan.map((item) => <p key={item}>{item}</p>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{audience === 'doctor' ? 'Medicine considerations' : 'Medicines to discuss'}</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {guide.medicine_considerations.length === 0 && <p className="text-muted-foreground">No medicine consideration was returned from the current chart.</p>}
          {guide.medicine_considerations.map((item) => <p key={item}>{item}</p>)}
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Questions for a clinician</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {guide.questions_for_clinician.map((item) => <p key={item}>{item}</p>)}
          <p className="text-xs text-muted-foreground">{guide.disclaimer}</p>
        </CardContent>
      </Card>
    </div>
  );
}
