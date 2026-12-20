import { Link } from 'react-router';
import { AlertTriangle, Clock3, ShieldAlert, Users } from 'lucide-react';
import { DemoNotice, PageHeader, SeverityBadge, StatCard } from 'src/components/pakhealth/chrome';
import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';
import { useAccessControl, useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { formatDateTime, greeting } from 'src/utils/pakhealth/format';
import { alertHiddenFromDoctor, redactGeneralMention } from 'src/utils/pakhealth/privacy';
import { isBackendMode } from 'src/config/env';

export default function DoctorOverviewPage() {
  const { session } = useAuth();
  const { patients } = usePatient();
  const { access } = useAccessControl();
  const { drafts, alerts, records } = useMedicalRecords();
  const backend = isBackendMode();
  const visibleAlerts = alerts.filter((item) => {
    const patient = patients.find((person) => person.id === item.patientId);
    if (!patient) return true;
    return !alertHiddenFromDoctor(patient, item, access[patient.id] !== false);
  });
  const visiblePending = records.filter((item) => (
    item.verificationStatus === 'pending' && (access[item.patientId] !== false || item.layer === 'general')
  )).map((item) => {
    const patient = patients.find((person) => person.id === item.patientId);
    if (!patient || access[patient.id] !== false) return item;
    return redactGeneralMention(patient, item);
  });
  const pending = drafts.filter((item) => item.status === 'extracted').length + visiblePending.length;
  const open = visibleAlerts.filter((item) => item.status === 'open');
  const critical = open.filter((item) => item.severity === 'critical').length;
  const caught = visibleAlerts.filter((item) => item.severity === 'critical' || item.severity === 'high').length;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Doctor overview"
        title={greeting(session?.name ?? 'Doctor')}
        description={backend
          ? 'Open an authorized patient chart, review pending records, and evaluate demonstration safety rules before a visit.'
          : 'Review dummy charts, sign simulated extractions, and read demonstration safety alerts before a visit.'}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Patients in the demo" value={patients.length} hint="Searchable dummy charts" />
        <StatCard icon={Clock3} tone="amber" label="Pending verifications" value={pending} hint="Drafts and unsigned records" />
        <StatCard icon={ShieldAlert} tone="red" label="Open alerts" value={open.length} hint={`${critical} critical`} />
        <StatCard icon={AlertTriangle} tone="navy" label="Conflicts caught" value={caught} hint="Critical and high, simulated" />
      </div>
      <Card>
        <CardHeader><CardTitle>Clinical impact snapshot</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-2xl font-semibold">{caught}</p>
            <p className="text-sm text-muted-foreground">Simulated drug or allergy conflicts caught</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">{visibleAlerts.length * 6} min</p>
            <p className="text-sm text-muted-foreground">Illustrative time saved, counting 6 minutes per alert</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">{open.length}</p>
            <p className="text-sm text-muted-foreground">Alerts still waiting for a demo review</p>
          </div>
          <DemoNotice>These figures are a demonstration model. They are not measured clinical outcomes.</DemoNotice>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent alerts</CardTitle>
            <Link to="/doctor/safety" className="text-sm text-primary">Safety centre</Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleAlerts.slice(0, 4).map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                </div>
                <SeverityBadge severity={item.severity} />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Waiting to sign</CardTitle>
            <Link to="/doctor/verify" className="text-sm text-primary">Verification queue</Link>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {drafts.filter((item) => item.status === 'extracted').map((item) => (
              <p key={item.id}>{item.fileName} · {item.diagnosis}</p>
            ))}
            {visiblePending.slice(0, 4).map((item) => (
              <p key={item.id}>{item.diagnosis} · {item.date}</p>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
