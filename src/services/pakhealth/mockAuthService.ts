import { appConfig } from 'src/config/env';
import { DEMO_ACCOUNTS, DEMO_OTP } from 'src/data/pakhealth/accounts';
import type { Account, PakState, Role, Session } from 'src/types/pakhealth';
import { withMock } from './delay';

export interface AuthSuccess {
  ok: true;
  session: Session;
}

export interface AuthFailure {
  ok: false;
  message: string;
}

function toSession(account: Account): Session {
  return {
    userId: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    patientId: account.patientId,
    phone: account.phone,
    city: account.city,
    title: account.title,
  };
}

function findAccount(email: string, users: Account[]) {
  const key = email.trim().toLowerCase();
  return (
    DEMO_ACCOUNTS.find((account) => account.email === key) ??
    users.find((account) => account.email.toLowerCase() === key)
  );
}

export async function loginWithPassword(
  email: string,
  password: string,
  state: Pick<PakState, 'users' | 'passwordOverrides'>,
): Promise<AuthSuccess | AuthFailure> {
  return withMock(() => {
    if (!appConfig.enableDemoAuth) {
      return { ok: false, message: 'Demo sign-in is disabled in this environment.' };
    }
    const account = findAccount(email, state.users);
    if (!account) {
      return { ok: false, message: 'No demonstration account uses that email.' };
    }
    const expected = state.passwordOverrides[account.email.toLowerCase()] ?? account.password;
    if (password !== expected) {
      return { ok: false, message: 'Password does not match this demo account.' };
    }
    return { ok: true, session: toSession(account) };
  });
}

export function accountByRole(role: Role): Account {
  const account = DEMO_ACCOUNTS.find((item) => item.role === role);
  if (!account) {
    return DEMO_ACCOUNTS[0];
  }
  return account;
}

export async function requestDemoOtp(email: string, users: Account[]) {
  return withMock(() => {
    const account = findAccount(email, users);
    if (!account) {
      return { ok: false as const, message: 'No demonstration account uses that email.' };
    }
    return {
      ok: true as const,
      email: account.email,
      code: DEMO_OTP,
      message: 'A demonstration code is ready. Use 123456.',
    };
  });
}

export function sessionFromAccount(account: Account) {
  return toSession(account);
}
