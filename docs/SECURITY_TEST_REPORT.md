# PakHealth AI — Security test report

Date: 2026-12-20  
Scope: non-production demonstration readiness  
Live Supabase and Gemini: **not verified**

## What was tested offline

- Missing, invalid, and unavailable authentication tokens
- AI routes reject unauthenticated users, doctors, disabled demo mode, invalid types, mismatched signatures, empty files, and oversized files
- Doctor pending list rejects patients
- Verify rejects self-created records, already verified records, and Specific History without consent
- Emergency consume allows doctor and paramedic, rejects patients
- Invalid, expired, and reused emergency tokens return distinct 403 messages
- Staff registration rejects non-admin users
- Doctor directory rejects doctors
- Patient profile returns CNIC last4 only
- Doctor safety evaluation requires consent
- Paramedic cannot evaluate safety rules
- Password-reset response does not reveal whether an email exists

Offline result: **66 passed, 1 skipped**. The skipped test is the opt-in live health check.

## Authorization model

The backend uses the Supabase service-role client, so RLS is bypassed. Application code must enforce:

- Role checks
- Patient ownership
- Specific History consent
- Demo-account checks for AI extraction
- One-time emergency token consumption

New routes follow that pattern. Frontend guards are not treated as authorization.

## Secrets

- React uses only `VITE_DATA_MODE` and `VITE_API_BASE_URL`
- Supabase secret key, Gemini key, and CNIC hash secret stay in `backend/.env`
- `backend/.env` is gitignored
- Current local `.env` still contains placeholder Supabase values

## Consent and history

- Specific History remains consent-gated
- Revocation is enforced by the existing consent helper on later reads
- Emergency access does not return Specific History
- There is still no public CNIC lookup

## Emergency access

- Tokens are stored as SHA-256 hashes
- Consume remains atomic through `consume_emergency_token`
- Success and failure attempts are audited
- Returned data is a minimum emergency summary
- Until migration 006 is applied, reused and revoked tokens may share the same `revoked_at` signal

## Clinical safety

- Rules are deterministic and versioned
- Gemini is not asked to make medication-safety decisions
- Alerts are labelled as demonstration rules requiring clinician review
- Backend mode does not fall back to scripted frontend scenarios

## AI workflow

- Patient confirmation saves `pending`, never `verified`
- Drafts expire and are single use
- Original files are not stored
- Real patient documents must not be sent to Gemini

## Remaining security work before any production claim

- Apply migrations only on a non-production project after approval
- Re-test consent revocation, token reuse, and AI draft expiry live
- Confirm Supabase Auth email reset and logout revocation live
- Create the first admin account out of band
- Review audit-log completeness on a live database
- Do not treat this report as production readiness

## Issues discovered

1. Service-role access means a missed application check would expose data. New routes were written with explicit role and consent checks, but live review is still required.
2. Emergency contact and reject metadata depend on unapplied migration 006.
3. Settings profile save in backend mode still updates the browser session only.
4. Local logout clears browser tokens even if the logout request fails; the UI now says server revocation depends on the backend response.
5. Placeholder credentials prevent live verification.
