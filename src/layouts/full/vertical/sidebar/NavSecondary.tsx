import { useAuth } from 'src/context/pakhealth/hooks';
import { ROLE_LABEL } from 'src/utils/pakhealth/labels';
import { isBackendMode } from 'src/config/env';

export function NavSecondary() {
  const { session } = useAuth();
  const backend = isBackendMode();
  return (
    <div className="-mx-4 border-t border-border px-5 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {backend ? 'Signed in' : 'Demo mode'}
      </p>
      <p className="mt-1 text-sm font-medium">{session ? ROLE_LABEL[session.role] : 'PakHealth AI'}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {backend
          ? 'This portal is showing the signed-in account and live chart data.'
          : 'Switch patient, doctor, or paramedic from the profile menu. No real authentication is connected.'}
      </p>
    </div>
  );
}
