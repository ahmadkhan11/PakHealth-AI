import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { useAuth } from 'src/context/pakhealth/hooks';
import { AuthShell } from './AuthShell';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { resetPassword, pendingAuth } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  return (
    <AuthShell
      title="Reset password"
      subtitle={pendingAuth?.otpVerified ? `Choose a new demo password for ${pendingAuth.email}.` : 'Verify the code before setting a password.'}
      footer={<p className="text-sm text-muted-foreground"><Link className="text-primary" to="/auth/forgot-password">Request a new code</Link></p>}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (password !== confirm) {
            setError('The two passwords do not match.');
            return;
          }
          const result = await resetPassword(password);
          if (!result.ok) {
            setError(result.message);
            return;
          }
          navigate('/auth/login');
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">Confirm password</Label>
          <Input id="confirm-password" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg">Update password</Button>
      </form>
    </AuthShell>
  );
}
