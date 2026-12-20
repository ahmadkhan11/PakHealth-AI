import {
  ClipboardPlus,
  Droplets,
  FileSearch,
  HeartPulse,
  IdCard,
  LayoutDashboard,
  QrCode,
  ScanLine,
  Settings,
  ShieldAlert,
  Siren,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from 'src/types/pakhealth';
import type { MenuItem } from './sidebaritems';

function item(name: string, url: string, icon: LucideIcon, badge?: string) {
  return {
    id: url,
    name,
    url,
    icon,
    badge: Boolean(badge),
    badgeContent: badge,
    badgeType: 'filled',
  };
}

export function buildPakHealthNav(role: Role, counts: { pending: number; alerts: number }): MenuItem[] {
  const pending = counts.pending > 0 ? String(counts.pending) : undefined;
  const alerts = counts.alerts > 0 ? String(counts.alerts) : undefined;

  if (role === 'doctor') {
    return [
      {
        heading: 'Care',
        items: [
          item('Overview', '/doctor/overview', LayoutDashboard),
          item('Patient Search', '/doctor/patients', FileSearch),
          item('Patient Medical Records', '/doctor/records', ClipboardPlus),
        ],
      },
      {
        heading: 'Clinical',
        items: [
          item('Prescription Verification', '/doctor/verify', ScanLine, pending),
          item('Clinical Safety Alerts', '/doctor/safety', ShieldAlert, alerts),
          item('Doctor Brief', '/doctor/brief', Stethoscope),
          item('Emergency token', '/emergency/lookup', Siren),
        ],
      },
      {
        heading: 'Account',
        items: [item('Settings', '/settings', Settings)],
      },
    ];
  }

  if (role === 'paramedic') {
    return [
      {
        heading: 'Emergency',
        items: [
          item('Emergency Access', '/emergency', Siren),
          item('CNIC Lookup', '/emergency/lookup', IdCard),
          item('Emergency Patient Card', '/emergency/card', HeartPulse),
        ],
      },
    ];
  }

  return [
    {
      heading: 'Care',
      items: [
        item('Overview', '/patient/overview', LayoutDashboard),
        item('My Medical History', '/patient/history', ClipboardPlus),
          item('General History', '/patient/history/general', Droplets),
          item('Specific History', '/patient/history/specific', HeartPulse),
        ],
      },
      {
        heading: 'Tools',
        items: [
          item('AI Report Scanner', '/patient/scanner', ScanLine, pending),
          item('Health Insights', '/patient/insights', Sparkles),
        item('Emergency QR', '/patient/emergency', QrCode),
      ],
    },
    {
      heading: 'Account',
      items: [item('Settings', '/settings', Settings)],
    },
  ];
}
