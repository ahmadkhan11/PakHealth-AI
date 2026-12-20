# PakHealth AI — Local setup (Windows PowerShell)

The React app stays at the repository root. The FastAPI backend lives in `backend/`.

This machine has **Python 3.12.10**. Backend source notes ask for Python 3.14. Offline tests have previously passed on 3.12.10.

**Manual approval is required** before:

- creating or selecting a Supabase project
- applying any migration
- bootstrapping the first administrator
- enabling live Supabase or Gemini tests
- switching the frontend from demo mode to backend mode for a shared demo

Do not apply migrations, create an admin, or run live tests until those approvals exist.

Never paste secret values into chat, tickets, screenshots, or committed files.

## 1. Supabase project setup

1. Create or choose a **non-production** Supabase project. Stop if the project might be production.
2. In Project Settings → API, copy the project URL, publishable key, secret key, and JWKS URL.
3. Put those values only in `backend/.env`. Copy from `backend/.env.example` if needed.
4. Generate a stable `CNIC_HASH_SECRET` and keep it. Changing it later breaks CNIC lookup for existing patients.
5. Leave `GEMINI_API_KEY` empty and `AI_DEMO_MODE=false` until synthetic Gemini testing is approved.
6. Confirm `backend/.env` is gitignored.

```powershell
cd D:\shadcndashboard
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python --version
python -m pip install --upgrade pip
pip install -r backend/requirements.txt
```

Placeholder values in `.env.example` are not valid credentials. Live tests refuse them.

## 2. Manual migration execution

**Requires manual approval. Do not run these statements until the project owner approves.**

In the Supabase SQL editor, run the files in this order, one file at a time:

1. `supabase/migrations/202612190001_initial_schema.sql`
2. `supabase/migrations/202612190002_healthcare_indexes.sql`
3. `supabase/migrations/202612190003_ai_demo_record_persistence.sql`
4. `supabase/migrations/202612190004_ai_demo_report_drafts.sql`
5. `supabase/migrations/202612190005_healthcare_schema_fixes.sql`
6. `supabase/migrations/202612190006_workflow_completion.sql`

See `docs/SUPABASE_MIGRATION_REVIEW.md`. These migrations have not been applied by the repository tooling.

## 3. First administrator bootstrap

**Requires manual approval.** Follow `docs/ADMIN_BOOTSTRAP_GUIDE.md`.

Summary:

1. Create a confirmed Auth user in the Supabase dashboard
2. Insert a `profiles` row with the same UUID and `role = 'admin'`
3. Verify the role in SQL and with `GET /api/auth/me`
4. Do not add a public admin-registration endpoint

This repository does not create the first admin automatically.

## 4. Synthetic account creation

Create only synthetic accounts.

1. Register a patient through `POST /api/patients/register` or the Register page
2. After the admin exists, create a doctor and a paramedic with `POST /api/auth/staff`
3. For Gemini tests, register or create one extra patient and set `is_demo = true` only on that profile:

```sql
UPDATE public.profiles
SET is_demo = TRUE
WHERE id = '<demo-patient-auth-uuid>'
  AND role = 'patient';
```

Use unique synthetic CNIC values. Do not use a real person's CNIC, email, or documents.

## 5. Patient, doctor, and paramedic login

Start the backend first. Then:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/auth/login -ContentType 'application/json' -Body (@{
  email = 'patient.demo@example.com'
  password = '<patient-password>'
} | ConvertTo-Json)
```

Repeat with the doctor and paramedic mailboxes. Confirm `user.role` is `patient`, `doctor`, or `paramedic`.

In the browser, open `http://localhost:5173/auth/login`. Demo-mode logins are separate from these backend accounts.

## 6. Gemini configuration for synthetic documents

**Requires manual approval.**

In `backend/.env`:

```
AI_DEMO_MODE=true
GEMINI_API_KEY=<backend-only key>
```

Restart FastAPI after changing those values. Use only synthetic PDF, JPEG, PNG, or WebP files, such as `backend/tests/samples/synthetic_lab_report.pdf`. Do not upload real patient reports. Keep the Gemini key out of every `VITE_` variable.

## 7. Backend startup

```powershell
cd D:\shadcndashboard
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --app-dir backend
```

- Backend: `http://127.0.0.1:8000`
- Swagger: `http://127.0.0.1:8000/docs`

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/health/database
```

`/health/database` succeeds only when Supabase credentials work and `profiles` exists.

## 8. Frontend startup

```powershell
cd D:\shadcndashboard
npm install
npm run dev
```

Vite serves `http://localhost:5173`.

Default `.env.development` keeps demo mode:

```
VITE_DATA_MODE=demo
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Backend mode, only after the API is healthy:

```
VITE_DATA_MODE=backend
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Do not add `/api` to the base URL. Restart Vite after changing the mode. Backend mode does not fall back to mock data.

## 9. Offline tests

```powershell
cd D:\shadcndashboard
.\.venv\Scripts\Activate.ps1
python -m compileall -q backend/app
$env:PYTHONPATH = (Resolve-Path .\backend).Path
.\.venv\Scripts\python.exe -m pytest .\backend\tests -v
npm run lint
npm run build
```

Offline pytest skips the live files unless the live flags are set.

## 10. Live integration tests

**Requires manual approval, non-production credentials, applied migrations, and synthetic doctor/paramedic accounts. Do not run until those exist.**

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

Gemini live tests also need:

```powershell
$env:PAKHEALTH_LIVE_GEMINI = "1"
$env:PAKHEALTH_LIVE_DEMO_EMAIL = "patient.demo@example.com"
$env:PAKHEALTH_LIVE_DEMO_PASSWORD = "<demo-patient-password>"
.\.venv\Scripts\python.exe -m pytest .\backend\tests\test_live_gemini.py -v
```

See `docs/LIVE_TEST_READINESS.md`. Live tests have not been reported as passed.

## 11. Browser testing

1. Keep demo mode available as the default
2. For backend-mode browser checks, set `VITE_DATA_MODE=backend` and restart Vite
3. Log in as the synthetic patient and confirm profile, history, consent, and emergency-token screens
4. Log in as the synthetic doctor and confirm pending review, verify, and reject
5. Log in as the synthetic paramedic and confirm emergency consume, then confirm ordinary history is unavailable
6. If Gemini is enabled, upload only the synthetic sample document
7. Restore `VITE_DATA_MODE=demo` when finished

## 12. Troubleshooting

| Symptom | Check |
| --- | --- |
| Backend will not start | `backend/.env` exists and required keys are present |
| `/health/database` returns 503 | Placeholder or wrong Supabase values; migrations not applied |
| Login returns profile not found | Auth user exists but `profiles` row is missing |
| Staff registration returns 403 | Caller is not `admin` |
| Doctor cannot see Specific History | Patient has not granted consent, or consent was revoked |
| Emergency consume returns 503 | `consume_emergency_token` missing; apply migrations 005 and 006 |
| Reused token says revoked | Migration 006 not applied |
| AI routes return 503 | `AI_DEMO_MODE` is false |
| AI extract returns 403 | Patient `is_demo` is not true |
| Gemini extract returns 502 | Backend Gemini key missing or invalid |
| Frontend still shows mock data | `VITE_DATA_MODE` is not `backend`, or Vite was not restarted |
| CORS error | Frontend origin missing from `CORS_ALLOWED_ORIGINS` |
| Live pytest skipped | `PAKHEALTH_LIVE_TESTS` and `PAKHEALTH_NON_PRODUCTION` are not both `1` |
| Live pytest fails on placeholders | Replace `.env.example` values with the non-production project credentials |

PowerShell does not support `&&`. Use `;` or separate commands.
