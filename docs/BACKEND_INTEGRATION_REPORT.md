# PakHealth AI — Backend integration report

Date: 2026-12-20  
Branch: `integrate/backend`  
Source backend: `https://github.com/aamna18/PakHealth-AI`  
Existing React app: preserved at the repository root

This is an integration report for a testable non-production demonstration. Live Supabase and Gemini success is **not** claimed. Placeholder backend credentials are present locally and are not committed. Production readiness is not claimed.

## A. Backend import

**Imported successfully** in the earlier integration pass.

Copied into this repository:

- `backend/app/`
- `backend/tests/`
- `backend/requirements.txt`
- `backend/.env.example`
- `supabase/migrations/`

The existing React dashboard and demo mode were preserved.

Python on this machine: 3.12.10. Backend installation notes ask for 3.14. Dependencies installed and the offline test suite passed on 3.12.10.

## B. Available backend APIs

See `docs/API_MAPPING.md`. This pass added:

- Refresh, logout, password-reset request, admin staff registration
- Patient and doctor profile reads
- Doctor directory and consent listing
- Pending-record queue, record detail, reject
- Paramedic emergency consume
- Deterministic safety evaluation and alert listing

## C. Frontend modules connected to real backend APIs

When `VITE_DATA_MODE=backend`:

- Login, refresh, session restore, logout request
- Password-reset email request
- Patient registration
- Patient profile, history, allergies, labs, vitals, prescriptions
- Doctor chart load by patient UUID, including profile and pending records
- Consent directory, list, grant, and revoke
- Scanner extract and patient confirmation
- Doctor pending queue, review, verify, and reject
- Demonstration safety-rule evaluation
- Patient laboratory indicator check
- Patient history summary and assistant
- Patient emergency token issue
- Doctor and paramedic emergency token consumption

Backend mode does not fall back to mock data after an API failure.

## D. Frontend modules still using mock data

Default local mode remains `VITE_DATA_MODE=demo`:

- Demo login, OTP, password reset, role switcher
- Seeded charts, simulated scanner, scripted safety scenarios
- Template doctor brief and Roman Urdu
- Dummy CNIC emergency lookup

## E. Missing or partial APIs

See `docs/MISSING_APIS.md`. Remaining items include doctor AI brief, profile writes, in-app password completion, CNIC search, and original document download.

## F. Database tables or migrations

Six migrations exist and were **not applied**. Migration `202612190006_workflow_completion.sql` adds reject metadata, emergency-contact columns, and emergency-token consumption timestamps. Details: `docs/DATABASE_SCHEMA_REPORT.md`.

## G. OCR and Gemini

See `docs/AI_OCR_WORKFLOW.md`. Patient confirmation saves a pending record. Doctor verification is a separate action. Original files are not stored. AI medications are not written as prescription rows.

## H. Required environment variables

Backend (`backend/.env`, never commit):

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `SUPABASE_JWKS_URL`
- `CNIC_HASH_SECRET`
- `GEMINI_API_KEY`
- `AI_DEMO_MODE`
- `CORS_ALLOWED_ORIGINS`

Frontend:

- `VITE_DATA_MODE=demo|backend`
- `VITE_API_BASE_URL=http://127.0.0.1:8000`

## I. Supabase configuration requirements

1. Create or choose a non-production Supabase project
2. Approve and apply the six migrations in order
3. Put URL, publishable key, secret key, and JWKS URL in `backend/.env`
4. Create synthetic patient, doctor, paramedic, and admin accounts
5. Mark only synthetic demo patients with `is_demo = true`
6. Keep the secret key on the backend only

## J. Security and authorization

- Frontend guards do not replace backend role checks
- Role switching is disabled in backend mode
- Specific History consent is enforced by doctor reads and Specific pending review
- Emergency access returns a minimum summary and is not a public CNIC lookup
- Refresh uses the stored refresh token
- Logout calls the backend, then clears local session data
- AI extraction must not receive real identifiable patient documents
- Extracted or patient-confirmed data is not treated as doctor-verified

## K. Backend test results

```
python -m compileall -q backend/app
pytest backend/tests -v
```

Result: **66 passed, 1 skipped**.

The skipped test is `test_live_integration.py::test_live_health_endpoint` because `PAKHEALTH_LIVE_TESTS` is unset. Live tests were not run and are not reported as passed.

## L. Frontend lint/build results

- `npm run lint`: passed with zero warnings
- `npm run build`: passed (`tsc` + Vite)

## M. Next actions requiring developer/user approval

1. Provide real Supabase URL and keys for a non-production project
2. Approve and apply the six migrations
3. Create synthetic patient, doctor, paramedic, and admin accounts
4. Mark synthetic demo patients with `is_demo = true`
5. Set `AI_DEMO_MODE=true` and a Gemini key only for synthetic documents
6. Set `VITE_DATA_MODE=backend` and restart Vite
7. Run the opt-in live suite and the manual test matrix
8. Do not upload real patient documents to the current Gemini demo workflow
