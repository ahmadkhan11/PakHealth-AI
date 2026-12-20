import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Switch } from 'src/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'src/components/ui/dialog';
import { DemoNotice, PageHeader } from 'src/components/pakhealth/chrome';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { appConfig, isBackendMode } from 'src/config/env';
import { useAccessControl, useAuth, usePatient } from 'src/context/pakhealth/hooks';
import { ROLE_LABEL } from 'src/utils/pakhealth/labels';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { session, settings, updateProfile, updateSettings, resetDemo } = useAuth();
  const { activePatient, updateEmergencyContact, updatePatientBasics } = usePatient();
  const { access, setSpecificAccess } = useAccessControl();
  const [name, setName] = useState(session?.name ?? '');
  const [phone, setPhone] = useState(session?.patientId ? activePatient?.phone ?? '' : session?.phone ?? '');
  const [city, setCity] = useState(session?.patientId ? activePatient?.city ?? '' : session?.city ?? '');
  const [bloodGroup, setBloodGroup] = useState(activePatient?.bloodGroup ?? '');
  const [contactName, setContactName] = useState(activePatient?.emergencyContact.name ?? '');
  const [contactRelation, setContactRelation] = useState(activePatient?.emergencyContact.relation ?? '');
  const [contactPhone, setContactPhone] = useState(activePatient?.emergencyContact.phone ?? '');
  const [confirmReset, setConfirmReset] = useState(false);
  const isPatient = session?.role === 'patient' && Boolean(session.patientId);

  if (!session) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings"
        title={isBackendMode() ? 'Account and preferences' : 'Demo preferences'}
        description={isBackendMode()
          ? 'Profile values shown here come from the signed-in chart. Preference changes stay in this browser.'
          : 'Changes stay in this browser. Reset restores the original dummy charts.'}
      />
      <Card>
        <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="settings-name">Name</Label>
            <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" value={session.email} readOnly />
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-phone">Phone</Label>
            <Input id="settings-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-city">City</Label>
            <Input id="settings-city" value={city} onChange={(event) => setCity(event.target.value)} />
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-2">Role: {ROLE_LABEL[session.role]}</p>
          {isPatient && (
            <div className="space-y-1">
              <Label htmlFor="settings-cnic">CNIC</Label>
              <Input id="settings-cnic" value={activePatient?.cnic || 'Not recorded'} readOnly />
            </div>
          )}
          {isPatient && (
            <div className="space-y-1">
              <Label htmlFor="settings-blood">Blood group</Label>
              <Input id="settings-blood" value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)} />
            </div>
          )}
          <div className="sm:col-span-2">
            <Button
              type="button"
              onClick={() => {
                updateProfile({ name, phone, city });
                if (isPatient && session.patientId) {
                  updatePatientBasics(session.patientId, { bloodGroup, phone, city });
                }
              }}
            >
              Save profile
            </Button>
          </div>
        </CardContent>
      </Card>
      {isPatient && session.patientId && (
        <Card>
          <CardHeader><CardTitle>Emergency contact</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="ec-name">Name</Label>
              <Input id="ec-name" value={contactName} onChange={(event) => setContactName(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ec-relation">Relation</Label>
              <Input id="ec-relation" value={contactRelation} onChange={(event) => setContactRelation(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ec-phone">Phone</Label>
              <Input id="ec-phone" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} />
            </div>
            <div className="sm:col-span-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => updateEmergencyContact(session.patientId!, {
                  name: contactName,
                  relation: contactRelation,
                  phone: contactPhone,
                })}
              >
                Save emergency contact
              </Button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-3">
              <div>
                <p className="text-sm font-medium">Allow doctors to view my Specific Medical History</p>
                <p className="text-xs text-muted-foreground">
                  {isBackendMode()
                    ? 'Backend consent is granted per doctor profile ID on the Medical History page.'
                    : 'Same control as the history page. Stored in this browser.'}
                </p>
              </div>
              {!isBackendMode() && (
                <Switch
                  checked={access[session.patientId] !== false}
                  onCheckedChange={(checked) => setSpecificAccess(session.patientId!, checked)}
                  aria-label="Allow doctors to view specific medical history"
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Preferences</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Preference
            label="Email alerts"
            hint="Stored locally. No email is sent."
            checked={settings.emailAlerts}
            onChange={(checked) => updateSettings({ emailAlerts: checked })}
          />
          <Preference
            label="SMS alerts"
            hint="Stored locally. No SMS is sent."
            checked={settings.smsAlerts}
            onChange={(checked) => updateSettings({ smsAlerts: checked })}
          />
          <Preference
            label="Audio readout"
            hint="Uses the browser speech voice for Roman Urdu explanations."
            checked={settings.audioReadout}
            onChange={(checked) => updateSettings({ audioReadout: checked })}
          />
          <Preference
            label="PDF export"
            hint="Opens the browser print dialog for briefs and emergency cards."
            checked={settings.pdfExport}
            onChange={(checked) => updateSettings({ pdfExport: checked })}
          />
        </CardContent>
      </Card>
      {!isBackendMode() && (
        <>
          <Card>
            <CardHeader><CardTitle>Prepared integration</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-muted-foreground">App: </span>{appConfig.name}</p>
              <p><span className="text-muted-foreground">Environment: </span>{appConfig.env}</p>
              <p><span className="text-muted-foreground">Data mode: </span>{appConfig.dataMode}</p>
              <p><span className="text-muted-foreground">API base: </span>{appConfig.apiBaseUrl}</p>
              <p><span className="text-muted-foreground">AI service: </span>{appConfig.aiServiceUrl || 'Handled by FastAPI'}</p>
              <p><span className="text-muted-foreground">Mock data: </span>{appConfig.enableMockData ? 'On' : 'Off'}</p>
              <p><span className="text-muted-foreground">Demo auth: </span>{appConfig.enableDemoAuth ? 'On' : 'Off'}</p>
              <DemoNotice>No backend secrets are stored in frontend environment variables. Backend mode never falls back to mock data after a real API failure.</DemoNotice>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Reset demonstration</CardTitle></CardHeader>
            <CardContent>
              <Button type="button" variant="destructive" onClick={() => setConfirmReset(true)}>Restore original dummy data</Button>
            </CardContent>
          </Card>
        </>
      )}
      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore the original demo?</DialogTitle>
            <DialogDescription>
              Signed records, access choices, alerts and the current session will return to the seeded dummy charts. You will need to sign in again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
                navigate('/auth/login');
              }}
            >
              Restore demo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Preference({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={(value) => onChange(value)} />
    </div>
  );
}
