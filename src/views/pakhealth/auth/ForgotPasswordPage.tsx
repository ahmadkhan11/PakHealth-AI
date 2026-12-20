import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/context/pakhealth/hooks';
import { AuthShell } from './AuthShell';
import { isBackendMode } from 'src/config/env';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { requestPasswordOtp, busy } = useAuth();
  const backend = isBackendMode();
  const [email, setEmail] = useState(backend ? '' : 'patient@pakhealth.demo');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  return (
    <AuthShell
      title="Forgot password"
      subtitle={backend
        ? 'Backend mode requests a Supabase Auth reset email. This screen does not accept a new password or a demonstration OTP.'
        : 'Enter a demo email. The next screen accepts the code 123456.'}
      footer={<p className="text-sm text-muted-foreground"><Link className="text-primary" to="/auth/login">Back to sign in</Link></p>}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');
          const result = await requestPasswordOtp(email);
          if (!result.ok) {
            setError(result.message);
            return;
          }
          if (backend) {
            setSent('If an account exists for that email, complete the reset from the Supabase email link.');
            return;
          }
          navigate('/auth/otp');
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">Email</Label>
          <Input id="forgot-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {sent && <p className="text-sm text-muted-foreground">{sent}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? 'Sending…' : backend ? 'Request reset email' : 'Send code'}</Button>
      </form>
    </AuthShell>
  );
}
