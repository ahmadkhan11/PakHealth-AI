import { useMemo, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Input } from '@/components/ui/input';
import { useAuth, usePatient } from 'src/context/pakhealth/hooks';
import { buildPakHealthNav } from '../sidebar/pakhealth-nav';

function Search() {
  const [query, setQuery] = useState('');
  const { session } = useAuth();
  const { patients, selectPatient } = usePatient();
  const role = session?.role ?? 'patient';

  const pages = useMemo(() => {
    const menu = buildPakHealthNav(role, { pending: 0, alerts: 0 });
    return menu.flatMap((section) => (
      section.items?.flatMap((item) => (
        item.url ? [{ name: item.name ?? '', url: item.url, path: section.heading ?? 'Page' }] : []
      )) ?? []
    ));
  }, [role]);

  const needle = query.trim().toLowerCase();
  const pageHits = needle
    ? pages.filter((item) => item.name.toLowerCase().includes(needle))
    : [];
  const people = role === 'doctor' && needle
    ? patients.filter((patient) => `${patient.name} ${patient.cnic}`.toLowerCase().includes(needle))
    : [];
  const emergency = role === 'paramedic' && needle
    ? patients.filter((patient) => patient.cnic.replace(/-/g, '').includes(needle.replace(/[^0-9]/g, '')) || patient.name.toLowerCase().includes(needle))
    : [];

  return (
    <div className="relative w-full">
      <div className="relative mx-auto flex w-full max-w-xs items-center">
        <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search pages or patients"
          className="rounded-lg pl-10!"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search PakHealth"
        />
      </div>
      {needle && (
        <div className="absolute start-0 top-11 z-10 w-full rounded-md border border-border bg-card shadow-md">
          <div className="max-h-72 space-y-1 overflow-auto p-2">
            {pageHits.length === 0 && people.length === 0 && emergency.length === 0 && (
              <p className="p-2 text-sm text-muted-foreground">Nothing matched.</p>
            )}
            {pageHits.map((item) => (
              <Link
                key={item.url}
                to={item.url}
                onClick={() => setQuery('')}
                className="block rounded-md px-2 py-2 text-sm hover:bg-primary/5"
              >
                <span className="font-medium">{item.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{item.path}</span>
              </Link>
            ))}
            {people.map((patient) => (
              <Link
                key={patient.id}
                to="/doctor/records"
                onClick={() => {
                  selectPatient(patient.id);
                  setQuery('');
                }}
                className="block rounded-md px-2 py-2 text-sm hover:bg-primary/5"
              >
                <span className="font-medium">{patient.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{patient.cnic}</span>
              </Link>
            ))}
            {emergency.map((patient) => (
              <Link
                key={patient.id}
                to={`/emergency/card?cnic=${encodeURIComponent(patient.cnic)}`}
                onClick={() => setQuery('')}
                className="block rounded-md px-2 py-2 text-sm hover:bg-primary/5"
              >
                <span className="font-medium">{patient.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Emergency card · {patient.cnic}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Search;
