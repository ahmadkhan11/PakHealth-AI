# PakHealth AI — Live test readiness

Date: 2026-12-20  
Live Supabase tests executed: **no**  
Live Gemini tests executed: **no**  
Browser end-to-end tests executed: **no**

This document separates the suites and records what is ready. It does not claim that live tests passed.

## Suite split

### 1. Offline mocked tests

Location: `backend/tests/test_*.py` except `test_live_integration.py` and `test_live_gemini.py`

These tests mock Supabase, Auth, and Gemini. They cover authentication failures, AI file checks, doctor review rules, emergency token classification, staff-role rejection, profile last4, and safety-rule evaluation.

They do not prove a live database, Auth project, or Gemini key.

Command:

```powershell
cd D:\shadcndashboard
$env:PYTHONPATH = (Resolve-Path .\backend).Path
.\.venv\Scripts\python.exe -m pytest .\backend\tests -v
```

Live files are collected and skipped unless the live flags are set.

### 2. Live Supabase integration tests

Location: `backend/tests/test_live_integration.py`  
Helpers: `backend/tests/live_support.py`

Required flags:

- `PAKHEALTH_LIVE_TESTS=1`
- `PAKHEALTH_NON_PRODUCTION=1`

The suite refuses placeholder Supabase credentials. It expects FastAPI at `http://127.0.0.1:8000` unless `PAKHEALTH_API_BASE` is set. A remote API base also requires `PAKHEALTH_ALLOW_REMOTE_API=1`.

Covered live cases:

| Case | Test |
| --- | --- |
| Supabase health | `test_live_health_endpoint` |
| Patient registration | module fixture |
| Authentication | `test_live_patient_registration_login_and_profile` |
| Patient profile | same |
| Medical record creation and retrieval | `test_live_medical_record_creation_and_retrieval` |
| Patient blocked from doctor operations | `test_live_patient_cannot_use_doctor_operations` |
| Consent grant and revocation | `test_live_consent_grant_and_revocation` |
| Doctor pending queue | `test_live_doctor_pending_queue_verify_and_reject` |
| Doctor verification and rejection | same |
| Paramedic blocked from ordinary history | `test_live_paramedic_cannot_read_normal_history` |
| Paramedic emergency access | `test_live_paramedic_emergency_access_reuse_and_expiry` |
| Emergency token reuse | same |
| Emergency token expiration | same, using a synthetic already-expired hash inserted for the test patient |
| Safety-rule evaluation | `test_live_safety_rule_evaluation` |

Doctor and paramedic cases skip if these are unset:

- `PAKHEALTH_LIVE_DOCTOR_EMAIL`
- `PAKHEALTH_LIVE_DOCTOR_PASSWORD`
- `PAKHEALTH_LIVE_PARAMEDIC_EMAIL`
- `PAKHEALTH_LIVE_PARAMEDIC_PASSWORD`

Cleanup deletes only the synthetic patient created by the suite. The address always starts with `pakhealth-live-`. Doctor, paramedic, admin, and demo accounts are not deleted.

### 3. Live Gemini tests

Location: `backend/tests/test_live_gemini.py`

Additional requirements:

- `PAKHEALTH_LIVE_GEMINI=1`
- `AI_DEMO_MODE=true`
- non-empty `GEMINI_API_KEY` in `backend/.env`
- `PAKHEALTH_LIVE_DEMO_EMAIL` / `PAKHEALTH_LIVE_DEMO_PASSWORD` for a patient with `profiles.is_demo = true`
- synthetic file `backend/tests/samples/synthetic_lab_report.pdf`

Covered cases:

- extract synthetic report into a draft
- confirm the draft into a pending record
- reject a second confirmation of the same draft

Cleanup deletes only the draft and record IDs created by that test. It does not delete the demo patient.

Do not upload real patient documents.

### 4. Browser end-to-end tests

There is no automated browser suite in this repository. Browser testing is manual:

1. Start backend and frontend
2. Set `VITE_DATA_MODE=backend` only after the backend is healthy
3. Log in as the synthetic patient, doctor, and paramedic
4. Exercise history, consent, verify/reject, emergency consume, and the synthetic scanner
5. Keep demo mode available by restoring `VITE_DATA_MODE=demo`

Frontend guards are not a substitute for API authorization tests.

## Current blockers before a live run

- `backend/.env` still contains placeholder Supabase values
- `GEMINI_API_KEY` is empty
- `AI_DEMO_MODE=false`
- Migrations have not been applied
- First admin, doctor, paramedic, and demo patient have not been created
- Live tests have not been approved or run

## Exact live commands

Do not run these until credentials, migrations, synthetic accounts, and approval are in place.

Offline first:

```powershell
cd D:\shadcndashboard
.\.venv\Scripts\Activate.ps1
$env:PYTHONPATH = (Resolve-Path .\backend).Path
.\.venv\Scripts\python.exe -m pytest .\backend\tests -v
```

Live Supabase, after the backend is running:

```powershell
cd D:\shadcndashboard
$env:PYTHONPATH = (Resolve-Path .\backend).Path
$env:PAKHEALTH_LIVE_TESTS = "1"
$env:PAKHEALTH_NON_PRODUCTION = "1"
$env:PAKHEALTH_LIVE_DOCTOR_EMAIL = "doctor.demo@example.com"
$env:PAKHEALTH_LIVE_DOCTOR_PASSWORD = "<doctor-password>"
$env:PAKHEALTH_LIVE_PARAMEDIC_EMAIL = "paramedic.demo@example.com"
$env:PAKHEALTH_LIVE_PARAMEDIC_PASSWORD = "<paramedic-password>"
.\.venv\Scripts\python.exe -m pytest .\backend\tests\test_live_integration.py -v
```

Live Gemini, after `AI_DEMO_MODE=true` and a backend restart:

```powershell
cd D:\shadcndashboard
$env:PYTHONPATH = (Resolve-Path .\backend).Path
$env:PAKHEALTH_LIVE_TESTS = "1"
$env:PAKHEALTH_NON_PRODUCTION = "1"
$env:PAKHEALTH_LIVE_GEMINI = "1"
$env:PAKHEALTH_LIVE_DEMO_EMAIL = "patient.demo@example.com"
$env:PAKHEALTH_LIVE_DEMO_PASSWORD = "<demo-patient-password>"
.\.venv\Scripts\python.exe -m pytest .\backend\tests\test_live_gemini.py -v
```

Unset the flags afterwards:

```powershell
Remove-Item Env:PAKHEALTH_LIVE_TESTS -ErrorAction SilentlyContinue
Remove-Item Env:PAKHEALTH_NON_PRODUCTION -ErrorAction SilentlyContinue
Remove-Item Env:PAKHEALTH_LIVE_GEMINI -ErrorAction SilentlyContinue
```

## Destructive-test rules

- Create only synthetic patients, doctors, paramedics, and documents
- Delete only rows owned by the live-test patient or the Gemini record IDs created in that run
- Do not truncate tables
- Do not run against production
- Do not print secrets, tokens, or passwords in logs

## Readiness verdict

The opt-in live suite now covers the requested workflows and remains disabled by default. Live tests were **not** run. The project is ready for a first non-production live attempt only after the manual credential, migration, and account steps in `docs/LOCAL_SETUP_GUIDE.md`.
