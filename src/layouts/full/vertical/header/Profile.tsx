import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { LogOut, Settings, UserRound } from 'lucide-react';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetClose,
} from 'src/components/ui/sheet';
import { Avatar, AvatarFallback } from 'src/components/ui/avatar';
import { Button } from 'src/components/ui/button';
import { useAuth } from 'src/context/pakhealth/hooks';
import type { Role } from 'src/types/pakhealth';
import { homeFor } from 'src/utils/pakhealth/format';
import { ROLE_LABEL } from 'src/utils/pakhealth/labels';
import { isBackendMode } from 'src/config/env';

const ROLES: Role[] = ['patient', 'doctor', 'paramedic'];

function initials(name: string) {
  return name.split(' ').slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

export default function ProfileSheet() {
  const navigate = useNavigate();
  const { session, switchRole, logout } = useAuth();
  const name = session?.name ?? 'PakHealth';

  function choose(role: Role) {
    switchRole(role);
    navigate(homeFor(role));
    toast.success(`Switched to the ${ROLE_LABEL[role]} demo`);
  }

  return (
    <Sheet>
      <SheetTrigger className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-primary/5" aria-label="Open profile and demo roles">
        <Avatar className="h-8 w-8">
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </Avatar>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-80">
        <SheetClose className="sr-only">Close</SheetClose>
        <div className="flex flex-col items-center gap-3 px-6 pt-10 text-center">
          <Avatar className="h-16 w-16">
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-lg font-semibold">{name}</h2>
            <p className="text-sm text-muted-foreground">{session?.email}</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-primary">
              {session ? ROLE_LABEL[session.role] : 'Demo'}
            </p>
          </div>
        </div>
        {!isBackendMode() && (
          <div className="mt-6 space-y-2 border-t px-6 py-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Demonstrate a role</p>
            {ROLES.map((role) => (
              <Button
                key={role}
                type="button"
                variant={session?.role === role ? 'default' : 'outline'}
                className="w-full justify-start"
                onClick={() => choose(role)}
              >
                <UserRound />
                {ROLE_LABEL[role]}
              </Button>
            ))}
          </div>
        )}
        {isBackendMode() && (
          <p className="mt-6 border-t px-6 py-4 text-sm text-muted-foreground">
            Backend mode uses the role stored on the signed-in profile. Role switching is disabled.
          </p>
        )}
        <div className="space-y-2 px-6">
          <Button type="button" variant="outline" className="w-full justify-start" onClick={() => navigate('/settings')}>
            <Settings />
            Settings
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full justify-start"
            onClick={() => {
              logout();
              navigate('/auth/login');
            }}
          >
            <LogOut />
            Log out
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
