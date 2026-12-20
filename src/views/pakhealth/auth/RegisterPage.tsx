import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { useAuth } from 'src/context/pakhealth/hooks';
import type { Role } from 'src/types/pakhealth';
import { AuthShell } from './AuthShell';
import { isBackendMode } from 'src/config/env';
import { homeFor } from 'src/utils/pakhealth/format';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [role, setRole] = useState<Role>('patient');
  const [cnic, setCnic] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [error, setError] = useState('');
  const backend = isBackendMode();

  return (
    <AuthShell
      title={backend ? 'Create a patient account' : 'Create a demo account'}
      subtitle={backend
        ? 'Create a patient account. Password must be at least 10 characters. Doctor and paramedic accounts are issued separately.'
        : 'Registration stays in this browser. The next step asks for the demonstration code 123456.'}
      footer={<p className="text-sm text-muted-foreground">Already registered? <Link className="text-primary" to="/auth/login">Sign in</Link></p>}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');
          const result = await register({ name, email, password, role: backend ? 'patient' : role, phone, city, cnic, bloodGroup, dateOfBirth });
          if (!result.ok) {
            setError(result.message);
            return;
          }
          navigate(backend ? homeFor('patient') : '/auth/otp');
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
        {backend ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="cnic">CNIC</Label>
              <Input id="cnic" value={cnic} onChange={(event) => setCnic(event.target.value)} placeholder="12345-1234567-1" required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="blood-group">Blood group</Label>
                <Input id="blood-group" value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)} placeholder="O+" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dob">Date of birth</Label>
                <Input id="dob" type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} />
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <NativeSelect id="role" className="w-full" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <NativeSelectOption value="patient">Patient</NativeSelectOption>
              <NativeSelectOption value="doctor">Doctor</NativeSelectOption>
              <NativeSelectOption value="paramedic">Emergency paramedic</NativeSelectOption>
            </NativeSelect>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="register-password">Password</Label>
          <Input id="register-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={backend ? 10 : undefined} required />
          {backend && <p className="text-xs text-muted-foreground">Use at least 10 characters.</p>}
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" className="w-full" size="lg">{backend ? 'Create patient account' : 'Continue to verification'}</Button>
      </form>
    </AuthShell>
  );
}
