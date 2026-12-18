import type { EmergencyCardData } from 'src/services/pakhealth/mockEmergencyService';
import { cn } from 'src/lib/utils';

function Line({ label, value, large }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="rounded-lg border bg-background px-3 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn('mt-1 font-semibold', large ? 'text-2xl' : 'text-base')}>{value}</p>
    </div>
  );
}

export function EmergencyCardView({ card, large = false }: { card: EmergencyCardData; large?: boolean }) {
  return (
    <div className={cn('rounded-2xl border-2 border-secondary bg-card p-4 shadow-sm', large && 'p-5')}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-primary">Emergency card</p>
          <h2 className={cn('font-semibold', large ? 'text-3xl' : 'text-xl')}>{card.name}</h2>
        </div>
        <div className="rounded-xl bg-secondary px-3 py-2 text-center text-secondary-foreground">
          <p className="text-[10px] uppercase tracking-wide">Blood group</p>
          <p className={cn('font-semibold', large ? 'text-3xl' : 'text-xl')}>{card.bloodGroup}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Line
          large={large}
          label="Severe allergies"
          value={card.severeAllergies.length ? card.severeAllergies.join(', ') : 'None recorded'}
        />
        <Line
          large={large}
          label="Active cardiac conditions"
          value={card.cardiac.length ? card.cardiac.join(', ') : 'None recorded'}
        />
        <Line
          large={large}
          label="Active dialysis"
          value={card.dialysis ?? 'None recorded'}
        />
        <Line
          large={large}
          label="Emergency contact"
          value={`${card.emergencyContact.name} · ${card.emergencyContact.relation} · ${card.emergencyContact.phone}`}
        />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        This card shows only the emergency fields. Private medical history is not included.
      </p>
    </div>
  );
}
