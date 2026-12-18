import { format } from 'date-fns';

export function formatDate(iso: string) {
  if (!iso) return '—';
  const safe = iso.length <= 10 ? `${iso}T00:00:00` : iso;
  const date = new Date(safe);
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, 'dd MMM yyyy');
}

export function formatDateTime(iso: string) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, 'dd MMM yyyy, hh:mm a');
}

export function todayISO() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function nowISO() {
  return new Date().toISOString();
}

export function greeting(name: string) {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return `${part}, ${name}`;
}

export function uid(prefix: string) {
  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

export function homeFor(role: 'patient' | 'doctor' | 'paramedic') {
  if (role === 'doctor') return '/doctor/overview';
  if (role === 'paramedic') return '/emergency';
  return '/patient/overview';
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function cnicDigits(value: string) {
  return value.replace(/[^0-9]/g, '');
}

export function normalizeCnic(value: string) {
  const digits = cnicDigits(value);
  if (digits.length !== 13) return value.trim();
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}
