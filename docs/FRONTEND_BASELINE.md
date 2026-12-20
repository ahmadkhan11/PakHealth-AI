# PakHealth AI — Frontend baseline before backend integration

Captured on 2026-12-19 before backend files were copied into this repository.

## Repository

| Item | Value |
| --- | --- |
| Root | `D:/shadcndashboard` |
| Branch at inspection | `main` |
| Integration branch | `integrate/backend` |
| HEAD | `3053012` (`docs: rename the project to PakHealth AI`) |
| Remote | `origin` → `https://github.com/ahmadkhan11/PakHealth-AI.git` |
| Working tree at first inspection | Clean |
| Uncommitted user work | None observed |

No `git reset --hard`, force-push, or overwrite of `package.json` / lockfiles was performed.

## Application

This is a Vite + React 19 + TypeScript SPA. The React app stays at the repository root. It was not moved into `frontend/` and was not replaced by the static frontend in `https://github.com/aamna18/PakHealth-AI`.

| Area | Location |
| --- | --- |
| Entry | `src/main.tsx`, `src/App.tsx` |
| Routes and role guards | `src/routes/Router.tsx`, `src/routes/guards.tsx` |
| Layout | `src/layouts/full`, `src/layouts/blank` |
| PakHealth state | `src/context/pakhealth/` |
| Theme | `src/context/shadcntheme/` |
| Types | `src/types/pakhealth.ts` |
| Mock services | `src/services/pakhealth/` |
| Demo data | `src/data/pakhealth/` |
| Scanner UI | `src/components/pakhealth/ScannerWorkspace.tsx` |
| History UI | `src/components/pakhealth/MedicalHistory.tsx` |
| Emergency UI | `src/views/pakhealth/emergency/`, `src/views/pakhealth/patient/EmergencyPage.tsx` |
| Safety UI | `src/views/pakhealth/doctor/SafetyPage.tsx` |
| Doctor brief | `src/views/pakhealth/doctor/BriefPage.tsx` |
| Roman Urdu explainer | `src/components/pakhealth/ExplainButton.tsx` |
| Config | `src/config/env.ts`, `.env.example`, `.env.development`, `.env.production` |

## Context providers

- `ThemeProvider` — light/dark theme
- `PakHealthProvider` — auth, patients, records, drafts, alerts, consent, notifications
- Demo persistence: `localStorage` key `pakhealth.demo.v1`, tab session `pakhealth.tab-session`

## Authentication (pre-integration)

- Mock login, register, OTP `123456`, and password reset
- Demo accounts: `patient@pakhealth.demo`, `doctor@pakhealth.demo`, `paramedic@pakhealth.demo`
- Role switcher in the profile sheet can impersonate any demo role
- Route guards: `RequireAuth`, `GuestOnly`, `RoleGuard`

## API configuration (pre-integration)

```
VITE_API_BASE_URL=http://localhost:8080/api
VITE_ENABLE_MOCK_DATA=true
VITE_ENABLE_DEMO_AUTH=true
VITE_ENABLE_AI_SIMULATION=true
VITE_ENABLE_EMERGENCY_DEMO=true
```

No real backend client existed. MSW starts in `src/main.tsx` with `onUnhandledRequest: 'bypass'`.

## Medical, scanner, emergency, safety

- Record types and dual-layer history live in `src/types/pakhealth.ts`
- Scanner accepts JPG/PNG/PDF under 2 MB and uses simulated extraction
- Patient confirmation and doctor verification were combined in the demo
- Emergency lookup used dummy CNIC `35202-1234567-1`
- Safety scenarios were scripted: penicillin/amoxicillin, kidney, HbA1c, warfarin/aspirin
- Doctor brief and Roman Urdu text came from local templates

## Environment and ignore rules (pre-integration)

`.gitignore` covered `node_modules/`, `dist/`, `.env`, and editor files. It did not ignore `backend/.env`, `.venv/`, or Python caches.
