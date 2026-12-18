import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from 'src/context/pakhealth/hooks';
import type { Role } from 'src/types/pakhealth';
import { homeFor } from 'src/utils/pakhealth/format';

export function RequireAuth() {
  const { session } = useAuth();
  const location = useLocation();
  if (!session) {
    return <Navigate to="/auth/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  if (session) return <Navigate to={homeFor(session.role)} replace />;
  return children;
}

export function RoleGuard({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/auth/login" replace />;
  if (!allow.includes(session.role)) return <Navigate to={homeFor(session.role)} replace />;
  return children;
}

export function HomeRedirect() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/auth/login" replace />;
  return <Navigate to={homeFor(session.role)} replace />;
}
