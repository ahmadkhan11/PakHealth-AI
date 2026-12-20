import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardContent } from 'src/components/ui/card';
import { cn } from 'src/lib/utils';
import type { RecordLayer, Severity, VerificationStatus } from 'src/types/pakhealth';
import { layerLabel, severityLabel, statusLabel } from 'src/utils/pakhealth/labels';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow && <p className="text-xs font-medium uppercase tracking-wide text-primary">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'teal',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: 'teal' | 'navy' | 'red' | 'amber' | 'green';
}) {
  const tones = {
    teal: 'bg-primary/10 text-primary',
    navy: 'bg-secondary/10 text-secondary',
    red: 'bg-red-500/10 text-red-700 dark:text-red-300',
    amber: 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  };
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', tones[tone])}>
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
      {children}
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    critical: 'bg-red-600 text-white',
    high: 'bg-orange-500 text-white',
    moderate: 'bg-amber-400 text-amber-950',
    informational: 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-100',
  };
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium', styles[severity])}>
      {severityLabel(severity)}
    </span>
  );
}

export function VerifyBadge({ status }: { status: VerificationStatus }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
      status === 'verified'
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
        : status === 'rejected'
          ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200'
          : 'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-100',
    )}
    >
      {statusLabel(status)}
    </span>
  );
}

export function LayerBadge({ layer }: { layer: RecordLayer }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
      layer === 'general'
        ? 'bg-primary/10 text-primary'
        : 'bg-secondary/10 text-secondary',
    )}
    >
      {layerLabel(layer)}
    </span>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed px-4 py-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
