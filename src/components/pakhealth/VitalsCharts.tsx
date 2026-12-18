import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from 'src/components/ui/chart';
import type { Patient } from 'src/types/pakhealth';
import { formatDate } from 'src/utils/pakhealth/format';
import { EmptyState } from './chrome';

const bpConfig = {
  systolic: { label: 'Systolic', color: 'var(--chart-1)' },
  diastolic: { label: 'Diastolic', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const sugarConfig = {
  fasting: { label: 'Fasting glucose', color: 'var(--chart-1)' },
  hba1c: { label: 'HbA1c', color: 'var(--chart-3)' },
} satisfies ChartConfig;

export function VitalsCharts({ patient }: { patient: Patient }) {
  const hasVitals = patient.vitals.bp.length > 0 || patient.vitals.glucose.length > 0 || patient.vitals.hba1c.length > 0;
  if (!hasVitals) {
    return <EmptyState title="No trend data yet" body="Blood pressure and glucose logs will appear here after records are added." />;
  }

  const bp = patient.vitals.bp.map((item) => ({
    ...item,
    label: formatDate(item.date),
  }));
  const sugar = patient.vitals.glucose.map((item) => {
    const hba = patient.vitals.hba1c.find((point) => point.date.slice(0, 7) === item.date.slice(0, 7));
    return { ...item, label: formatDate(item.date), hba1c: hba?.value };
  });

  const sugarData: { label: string; fasting?: number; hba1c?: number }[] = sugar.length
    ? sugar.map((item) => ({ label: item.label, fasting: item.fasting, hba1c: item.hba1c }))
    : patient.vitals.hba1c.map((item) => ({ label: formatDate(item.date), hba1c: item.value }));

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Blood pressure</CardTitle>
        </CardHeader>
        <CardContent>
          {bp.length === 0 ? (
            <EmptyState title="No blood pressure logs" body="Add a blood pressure record with a reading such as 138/86." />
          ) : (
            <ChartContainer config={bpConfig} className="aspect-auto h-64 w-full">
              <LineChart data={bp} margin={{ left: 4, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="systolic" stroke="var(--color-systolic)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="diastolic" stroke="var(--color-diastolic)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Glucose and HbA1c</CardTitle>
        </CardHeader>
        <CardContent>
          {sugar.length === 0 && patient.vitals.hba1c.length === 0 ? (
            <EmptyState title="No glucose logs" body="Fasting glucose and HbA1c points from the demo chart show up here." />
          ) : (
            <ChartContainer config={sugarConfig} className="aspect-auto h-64 w-full">
              <LineChart
                data={sugarData}
                margin={{ left: 4, right: 8, top: 8 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis yAxisId="glucose" tickLine={false} axisLine={false} width={32} />
                <YAxis yAxisId="hba1c" orientation="right" tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line yAxisId="glucose" type="monotone" dataKey="fasting" stroke="var(--color-fasting)" strokeWidth={2} dot={false} />
                <Line yAxisId="hba1c" type="monotone" dataKey="hba1c" stroke="var(--color-hba1c)" strokeWidth={2} />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
