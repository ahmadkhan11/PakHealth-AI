import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from 'src/components/ui/input-otp';
import { useAuth } from 'src/context/pakhealth/hooks';
import { homeFor } from 'src/utils/pakhealth/format';
import { AuthShell } from './AuthShell';

export default function OtpPage() {
  const navigate = useNavigate();
  const { pendingAuth, verifyOtp, session } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  return (
    <AuthShell
      title="OTP verification"
      subtitle={pendingAuth ? `Code for ${pendingAuth.email}. Use 123456 for this demonstration.` : 'Request a code from registration or password reset first.'}
      footer={<p className="text-sm text-muted-foreground"><Link className="text-primary" to="/auth/login">Back to sign in</Link></p>}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setLoading(true);
          setError('');
          const result = await verifyOtp(code);
          setLoading(false);
          if (!result.ok) {
            setError(result.message);
            return;
          }
          if (result.data.purpose === 'reset') {
            navigate('/auth/reset-password');
            return;
          }
          navigate(homeFor(pendingAuth?.registration?.role ?? session?.role ?? 'patient'));
        }}
      >
        <div className="space-y-2">
          <p className="text-sm font-medium" id="otp-label">6-digit code</p>
          <InputOTP maxLength={6} value={code} onChange={setCode} aria-labelledby="otp-label">
            <InputOTPGroup>
              <InputOTPSlot index={0} className="size-10" />
              <InputOTPSlot index={1} className="size-10" />
              <InputOTPSlot index={2} className="size-10" />
              <InputOTPSlot index={3} className="size-10" />
              <InputOTPSlot index={4} className="size-10" />
              <InputOTPSlot index={5} className="size-10" />
            </InputOTPGroup>
          </InputOTP>
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg" disabled={loading || code.length < 6}>
          {loading ? 'Checking code…' : 'Verify code'}
        </Button>
      </form>
    </AuthShell>
  );
}
