import { MedicalHistory } from 'src/components/pakhealth/MedicalHistory';
import { EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { Label } from 'src/components/ui/label';
import { NativeSelect, NativeSelectOption } from 'src/components/ui/native-select';
import { useAccessControl, usePatient } from 'src/context/pakhealth/hooks';
import { isBackendMode } from 'src/config/env';

export default function DoctorRecordsPage() {
  const { patients, activePatient, selectPatient } = usePatient();
  const { access } = useAccessControl();
  const backend = isBackendMode();
  if (!activePatient) return <EmptyState title="Choose a patient" body={backend ? 'Open a patient chart by UUID from Patient search.' : 'Search the demo directory to open a chart.'} />;
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Patient medical records"
        title={activePatient.name}
        description={`${activePatient.age ? `${activePatient.age} years` : 'Age not recorded'} · ${activePatient.bloodGroup || 'Blood group not recorded'} · ${backend ? 'CNIC last 4' : 'dummy CNIC'} ${activePatient.cnic || 'not recorded'}. ${access[activePatient.id] === false ? 'Specific History is hidden.' : 'Both history layers are available.'}`}
        actions={(
          <div className="space-y-1">
            <Label htmlFor="record-patient" className="sr-only">Patient</Label>
            <NativeSelect id="record-patient" value={activePatient.id} onChange={(event) => selectPatient(event.target.value)}>
              {patients.map((item) => (
                <NativeSelectOption key={item.id} value={item.id}>{item.name}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      />
      <MedicalHistory key={activePatient.id} patient={activePatient} audience="doctor" />
    </div>
  );
}
