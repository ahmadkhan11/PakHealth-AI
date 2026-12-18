import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { useAuth } from 'src/context/pakhealth/hooks';
import type { Role } from 'src/types/pakhealth';
import { AuthShell } from './AuthShell';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [role, setRole] = useState<Role>('patient');
  const [error, setError] = useState('');

  return (
    <AuthShell
      title="Create a demo account"
      subtitle="Registration stays in this browser. The next step asks for the demonstration code 123456."
      footer={<p className="text-sm text-muted-foreground">Already registered? <Link className="text-primary" to="/auth/login">Sign in</Link></p>}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');
          const result = await register({ name, email, password, role, phone, city });
          if (!result.ok) {
            setError(result.message);
            return;
          }
          navigate('/auth/otp');
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input id="name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="register-email">Email</Label>
          <Input id="register-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input id="city" value={city} onChange={(event) => setCity(event.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="role">Role</Label>
          <NativeSelect id="role" className="w-full" value={role} onChange={(event) => setRole(event.target.value as Role)}>
            <NativeSelectOption value="patient">Patient</NativeSelectOption>
            <NativeSelectOption value="doctor">Doctor</NativeSelectOption>
            <NativeSelectOption value="paramedic">Emergency paramedic</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="register-password">Password</Label>
          <Input id="register-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg">Continue to verification</Button>
      </form>
    </AuthShell>
  );
}
