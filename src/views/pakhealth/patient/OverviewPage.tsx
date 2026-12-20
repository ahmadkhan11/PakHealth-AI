import { Link } from 'react-router';
import { Activity, AlertTriangle, ClipboardList, FileClock, ShieldAlert } from 'lucide-react';
import { ExplainButton } from 'src/components/pakhealth/ExplainButton';
import { DemoNotice, PageHeader, StatCard, VerifyBadge } from 'src/components/pakhealth/chrome';
import { VitalsCharts } from 'src/components/pakhealth/VitalsCharts';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';
import { useAuth, useMedicalRecords } from 'src/context/pakhealth/hooks';
import { usePatient } from 'src/context/pakhealth/hooks';
import { formatDate, formatDateTime, greeting } from 'src/utils/pakhealth/format';
import { EmptyState } from 'src/components/pakhealth/chrome';
import { isBackendMode } from 'src/config/env';

export default function PatientOverviewPage() {
  const { session, busy } = useAuth();
  const { activePatient } = usePatient();
  const { recordsFor, drafts, alerts, activities } = useMedicalRecords();
  const backend = isBackendMode();
  const patient = activePatient;
  if (!patient) {
    if (backend && busy) return <EmptyState title="Loading chart" body="Opening the live patient chart." />;
    return <EmptyState title="No chart is linked" body={backend ? 'Sign in with a patient account to open the live chart.' : 'Sign in with the patient demo or register a patient account.'} />;
  }
  const records = recordsFor(patient.id);
  const pendingRecords = records.filter((item) => item.verificationStatus === 'pending').length;
  const pendingDrafts = drafts.filter((item) => item.patientId === patient.id && item.status === 'extracted').length;
  const critical = alerts.filter((item) => item.patientId === patient.id && item.status === 'open' && item.severity === 'critical').length;
  const activeConditions = patient.conditions.filter((item) => item.status === 'active');
  const prescriptions = records.filter((item) => item.type === 'prescription').slice(0, 4);
  const labs = records.filter((item) => item.type === 'lab-report').slice(0, 4);
  const mine = activities.filter((item) => item.patientId === patient.id).slice(0, 5);
  const hba = [...patient.vitals.hba1c].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Patient overview"
        title={greeting(patient.name.split(' ')[0])}
        description={backend
          ? 'Your Health. Your History. Your Future. This chart is loaded from the backend for the signed-in patient.'
          : 'Your Health. Your History. Your Future. This chart uses dummy records for the PakHealth demonstration.'}
        actions={<Link to="/patient/history" className="text-sm font-medium text-primary">Open medical history</Link>}
      />
      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Identity label="Patient" value={patient.name} />
          <Identity label={backend ? 'CNIC last 4' : 'Dummy CNIC'} value={patient.cnic || 'Not recorded'} />
          <Identity label="Blood group" value={patient.bloodGroup || 'Not recorded'} />
          <Identity label="Age" value={patient.age ? `${patient.age} years` : 'Not recorded'} />
          <Identity label="Emergency contact" value={patient.emergencyContact.name ? `${patient.emergencyContact.name} · ${patient.emergencyContact.phone}` : 'Not recorded'} />
          <Identity label="Last checkup" value={patient.lastCheckup ? formatDate(patient.lastCheckup) : 'Not recorded'} />
          <Identity label="City" value={patient.city} />
          <Identity label="Signed in as" value={session?.email ?? patient.name} />
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ClipboardList} label="Total medical records" value={records.length} hint="General and specific" />
        <StatCard icon={Activity} tone="navy" label="Active conditions" value={activeConditions.length} hint={backend ? 'From the live chart' : 'From the demo chart'} />
        <StatCard icon={FileClock} tone="amber" label="Pending verifications" value={pendingRecords + pendingDrafts} hint="Records and scans" />
        <StatCard icon={ShieldAlert} tone="red" label="Critical alerts" value={critical} hint={backend ? 'Open chart alerts' : 'Open demonstration alerts'} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Active medical conditions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {activeConditions.length === 0 && <p className="text-sm text-muted-foreground">None recorded.</p>}
            {activeConditions.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 border-b pb-2 last:border-0">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">Since {formatDate(item.since)} · {item.layer === 'general' ? 'General' : 'Specific'}</p>
                </div>
                <span className="text-xs uppercase text-muted-foreground">{item.severity}</span>
              </div>
            ))}
            <ExplainButton topic="hypertension" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Allergies and medicines</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p><span className="text-muted-foreground">Allergies: </span>{patient.allergies.map((item) => `${item.name} (${item.severity})`).join(', ') || 'None recorded'}</p>
            <ul className="space-y-1">
              {patient.activeMedications.map((item) => (
                <li key={item.name}>{item.name} {item.dose} · {item.frequency}</li>
              ))}
            </ul>
            <ExplainButton topic="penicillin" />
            <ExplainButton topic="metformin" context={{ medicine: 'Metformin' }} />
          </CardContent>
        </Card>
      </div>
      <VitalsCharts patient={patient} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent prescriptions</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Diagnosis</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prescriptions.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.date)}</TableCell>
                    <TableCell>{item.diagnosis}</TableCell>
                    <TableCell><VerifyBadge status={item.verificationStatus} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent lab reports</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {labs.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.date)}</TableCell>
                    <TableCell>{item.labs?.[0] ? `${item.labs[0].name} ${item.labs[0].result}${item.labs[0].unit}` : item.diagnosis}</TableCell>
                    <TableCell><VerifyBadge status={item.verificationStatus} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {hba.length > 1 && (
              <div className="mt-3">
                <ExplainButton topic="hba1c" context={{ prev: String(hba[hba.length - 2].value), current: String(hba[hba.length - 1].value) }} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Pending doctor verifications</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {records.filter((item) => item.verificationStatus === 'pending').map((item) => (
              <p key={item.id}>{formatDate(item.date)} · {item.diagnosis}</p>
            ))}
            {drafts.filter((item) => item.patientId === patient.id && item.status === 'extracted').map((item) => (
              <p key={item.id}>{item.fileName} · simulated extraction waiting</p>
            ))}
            {pendingRecords + pendingDrafts === 0 && <p className="text-muted-foreground">Nothing is waiting.</p>}
            <Link to="/patient/scanner" className="inline-block text-primary">Open the scanner</Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent medical activity</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {mine.map((item) => (
              <div key={item.id}>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(item.at)} · {item.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <DemoNotice>
        <span className="inline-flex items-center gap-1"><AlertTriangle className="size-3.5" /> {backend ? 'Open alerts are safety checks on this chart. They are not clinical advice.' : 'Open alerts on this chart are demonstration rules. They are not clinical advice.'}</span>
      </DemoNotice>
    </div>
  );
}

function Identity({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}
