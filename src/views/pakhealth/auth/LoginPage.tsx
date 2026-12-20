import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Checkbox } from 'src/components/ui/checkbox';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { DEMO_PASSWORD } from 'src/data/pakhealth/accounts';
import { useAuth } from 'src/context/pakhealth/hooks';
import { homeFor } from 'src/utils/pakhealth/format';
import { AuthShell } from './AuthShell';
import { isBackendMode } from 'src/config/env';

const DEMOS = [
  { label: 'Patient', email: 'patient@pakhealth.demo' },
  { label: 'Doctor', email: 'doctor@pakhealth.demo' },
  { label: 'Paramedic', email: 'paramedic@pakhealth.demo' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, busy } = useAuth();
  const backend = isBackendMode();
  const [email, setEmail] = useState(backend ? '' : 'patient@pakhealth.demo');
  const [password, setPassword] = useState(backend ? '' : DEMO_PASSWORD);
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  async function submit(nextEmail = email, nextPassword = password) {
    setError('');
    const result = await login(nextEmail, nextPassword, remember);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    navigate(homeFor(result.session.role));
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle={backend ? 'Sign in with a Supabase account through the FastAPI login endpoint.' : 'Use a demonstration account. Password for every demo profile is Demo@123.'}
      footer={(
        <p className="text-sm text-muted-foreground">
          New to the demo? <Link className="text-primary" to="/auth/register">Create an account</Link>
        </p>
      )}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button type="button" className="text-xs text-primary" onClick={() => setShowPassword((value) => !value)}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2 text-muted-foreground" htmlFor="remember">
            <Checkbox id="remember" checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
            Remember this browser
          </label>
          <Link to="/auth/forgot-password" className="text-primary">Forgot password?</Link>
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      {!backend && <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Demo accounts</p>
        <div className="grid gap-2">
          {DEMOS.map((item) => (
            <Button
              key={item.email}
              type="button"
              variant="outline"
              className="justify-between"
              disabled={busy}
              onClick={() => {
                setEmail(item.email);
                setPassword(DEMO_PASSWORD);
                void submit(item.email, DEMO_PASSWORD);
              }}
            >
              <span>{item.label}</span>
              <span className="text-muted-foreground">{item.email}</span>
            </Button>
          ))}
        </div>
      </div>}
    </AuthShell>
  );
}
