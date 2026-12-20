import type { ReactNode } from 'react';
import { HeartPulse } from 'lucide-react';
import { Link } from 'react-router';
import { appConfig, isBackendMode } from 'src/config/env';
import { ModeBanner } from 'src/components/pakhealth/ModeBanner';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[oklch(0.27_0.07_258)] p-10 text-white lg:flex">
        <Link to="/auth/login" className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/15">
            <HeartPulse className="size-5" />
          </span>
          <span>
            <span className="block text-lg font-semibold">{appConfig.name}</span>
            <span className="block text-xs text-white/70">{appConfig.tagline}</span>
          </span>
        </Link>
        <div className="max-w-md space-y-4">
          <h1 className="text-4xl font-semibold leading-tight">A clinical chart that stays with the patient.</h1>
          <p className="text-sm leading-relaxed text-white/80">
            {isBackendMode()
              ? 'Review general and specific history, scan reports, and open a limited emergency card from the live chart.'
              : 'Review general and specific history, simulate document checks, and open a limited emergency card. Every record in this build is dummy data.'}
          </p>
          <ul className="space-y-2 text-sm text-white/85">
            <li>{isBackendMode() ? 'Patient, doctor, and paramedic portals' : 'Patient, doctor, and paramedic demonstration modes'}</li>
            <li>Dual-layer history with patient-controlled access</li>
            <li>{isBackendMode() ? 'Safety checks and AI guidance, not a diagnosis' : 'Simulated safety checks, not clinical advice'}</li>
          </ul>
        </div>
        <p className="text-xs text-white/60">
          {isBackendMode() ? 'Authorized clinical access only.' : 'Frontend demonstration. No hospital system is connected.'}
        </p>
      </section>
      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <Link to="/auth/login" className="mb-6 flex items-center gap-2 text-foreground">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <HeartPulse className="size-4" />
              </span>
              <span className="font-semibold">{appConfig.name}</span>
            </Link>
          </div>
          <ModeBanner />
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
          {footer}
        </div>
      </section>
    </div>
  );
}
