import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';
import { EmptyState, PageHeader } from 'src/components/pakhealth/chrome';
import { useAccessControl, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { isBackendMode } from 'src/config/env';
import { lookupPatientByCnic } from 'src/services/api/patientApi';
import { errorMessage } from 'src/services/api/apiClient';

export default function PatientSearchPage() {
  const navigate = useNavigate();
  const { patients, selectPatient } = usePatient();
  const { access } = useAccessControl();
  const { loadDoctorPatient } = useMedicalRecords();
  const [query, setQuery] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [matchedName, setMatchedName] = useState('');
  const backend = isBackendMode();

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return patients.filter((patient) => {
      const conditions = patient.conditions
        .filter((item) => access[patient.id] !== false || item.layer === 'general')
        .map((item) => item.name)
        .join(' ');
      const haystack = `${patient.name} ${patient.cnic} ${patient.city} ${patient.bloodGroup} ${conditions}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [patients, query, access]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Patient search"
        title={backend ? 'Find a patient by CNIC' : 'Find a demonstration chart'}
        description={backend
          ? 'Enter the patient CNIC with or without dashes. Specific History still requires active consent.'
          : 'Search by name, dummy CNIC, city, blood group, or a condition you are allowed to see.'}
      />
      {backend ? (
        <form
          className="max-w-xl space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setLookupError('');
            setMatchedName('');
            try {
              const match = await lookupPatientByCnic(query.trim());
              setMatchedName(match.full_name);
              const result = await loadDoctorPatient(match.patient_id);
              if (!result.ok) {
                setLookupError(result.message);
                return;
              }
              selectPatient(match.patient_id);
              navigate('/doctor/records');
            } catch (error) {
              setLookupError(errorMessage(error, 'No patient matched that CNIC.'));
            }
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="patient-search">CNIC</Label>
            <Input
              id="patient-search"
              value={query}
              placeholder="35202-1234567-1"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {matchedName && <p className="text-sm text-muted-foreground">Matched {matchedName}</p>}
          {lookupError && <p className="text-sm text-destructive">{lookupError}</p>}
          <Button type="submit">Open record</Button>
        </form>
      ) : (
      <div className="max-w-xl space-y-1">
        <Label htmlFor="patient-search">Search</Label>
        <Input id="patient-search" value={query} placeholder="Name or CNIC" onChange={(event) => setQuery(event.target.value)} />
      </div>
      )}
      {!backend && (rows.length === 0 ? (
        <EmptyState title="No patient matched" body="Try Ayesha, Hassan, Fatima, or a dummy CNIC such as 35202-1234567-1." />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Dummy CNIC</TableHead>
                <TableHead>Age</TableHead>
                <TableHead>Blood</TableHead>
                <TableHead>Access</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell>
                    <p className="font-medium">{patient.name}</p>
                    <p className="text-xs text-muted-foreground">{patient.city}</p>
                  </TableCell>
                  <TableCell>{patient.cnic}</TableCell>
                  <TableCell>{patient.age}</TableCell>
                  <TableCell>{patient.bloodGroup}</TableCell>
                  <TableCell>{access[patient.id] === false ? 'General only' : 'General + specific'}</TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        selectPatient(patient.id);
                        navigate('/doctor/records');
                      }}
                    >
                      Open record
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
