# PakHealth AI — End-to-end gap audit

Date: 2026-12-20  
Branch: `integrate/backend`  
HEAD at audit: `3053012` plus uncommitted integration work

This audit compares the previous integration report with the actual route handlers, schemas, frontend services, and consuming screens. OpenAPI path presence was not treated as proof that a workflow is complete.

## Repository state

- Branch: `integrate/backend`
- Last commit: `3053012 docs: rename the project to PakHealth AI`
- Working tree: uncommitted backend import and frontend API client work
- Live Supabase credentials: not configured (`backend/.env` still has placeholders)
- Migrations: five existing files, none applied from this workspace

## Reported connections checked against code

| Reported connection | Actual implementation | Finding |
| --- | --- | --- |
| Login / `/api/auth/me` | `authApi.ts` + `PakHealthProvider` | Wired. No refresh, logout revoke, or password reset. |
| Patient registration | `POST /api/patients/register` | Wired. Patient only. |
| Patient history | `/api/medical-records/me` plus allergies/labs/vitals/prescriptions | Wired. Profile fields such as blood group were not loaded from a profile API. |
| Doctor chart | Timeline + verified record lists | Wired by patient UUID. No directory. |
| Consent | Grant/revoke by doctor UUID | Wired. No consent list or doctor directory. |
| Scanner | extract + review | Wired for patients. Doctor pending queue missing. |
| Doctor verify | Verify by typed record ID | Incomplete workflow. |
| Safety | Patient `detect-alerts` only | Four demonstration rules were not implemented. |
| Emergency | Patient token create; doctor consume | Paramedic consume blocked. Failed attempts not audited. |
| Demo mode | Mock services | Still present and must remain. |

## Broken or incomplete contracts

1. **Doctor pending queue.** `GET /api/medical-records/patients/{id}` filters `verification_status = verified`. A doctor cannot discover pending AI or manual records.
2. **Record detail for doctors.** There is no `GET /api/medical-records/{record_id}`.
3. **Rejection.** Schema allows `rejected`, but no reject endpoint exists.
4. **Verify consent.** Current verify requires consent for every record, including general history.
5. **Emergency role.** `POST /api/emergency/access` calls `require_role(..., "doctor")`.
6. **Emergency payload.** Response has identity, allergies, and vitals. It does not return critical conditions or emergency contact. Those fields are also absent from the current `patients` table.
7. **Emergency errors.** Invalid, expired, revoked, and reused tokens all collapse to one 403 after consume fails.
8. **Safety engine.** `detect-alerts` only checks flags and supplied ranges. Penicillin/amoxicillin, renal risk, HbA1c trend, and warfarin/aspirin are frontend demo rules only.
9. **Alert persistence.** `safety_alerts` exists and is unused.
10. **Profiles.** `/api/auth/me` returns `id`, `full_name`, `role` only. No patient profile GET, no doctor demographics GET.
11. **Consent listing.** Grant and revoke exist. Patients cannot list current consent state.
12. **Doctor directory.** Consent UI asks for a UUID because no directory exists.
13. **Auth completion.** Login returns `refresh_token`, but FastAPI has no refresh, logout, or recover route.
14. **Staff accounts.** Public registration always creates a patient. Doctor/paramedic self-registration must stay closed.
15. **Frontend backend mode.** Doctor chart uses a placeholder name `Patient {id prefix}`. Verify page has no queue. Safety page tells the doctor the four rules are off. Paramedic consume is rejected by the API.
16. **Hardcoded demo values.** Demo mode still uses seeded charts. Backend mode must not present those values as live records.

## Authorization notes

The backend uses the Supabase service-role client, so RLS is bypassed. Every new route must enforce role, ownership, and Specific History consent in application code.

Paramedic users must not receive ordinary medical-history routes. Emergency access must remain token-based and must not add public CNIC lookup.

## Schema notes

Existing `medical_records.verification_status` already includes `rejected`. Rejection can be stored without a new status value. `verified_by` / `verified_at` can record the reviewing doctor, but a dedicated reject reason is clearer and is documented in migration `202612190006`.

`patients` has no emergency-contact columns. Returning emergency contact requires a documented migration.

## Testing notes

Current backend tests are mocked/offline. Live end-to-end tests cannot run until a non-production Supabase project, applied migrations, and synthetic accounts exist.

## Work authorized by this audit

Implement the missing APIs and connect the existing screens. Do not apply migrations automatically. Do not remove demo mode. Do not treat patient confirmation as doctor verification.

## Implementation status after this pass

The gaps above were used as the work list. After implementation:

- Pending queue, record detail, verify, and reject APIs exist and the doctor verify screen uses them
- Emergency consume accepts doctor and paramedic roles and returns a minimum summary
- Deterministic safety rules exist and backend-mode safety screens call them
- Profile, consent-list, and doctor-directory APIs exist
- Refresh, password-reset request, logout request, and admin staff registration exist
- Migration `202612190006` was written and not applied
- Live Supabase and Gemini remain unverified

See `docs/BACKEND_INTEGRATION_REPORT.md` and `docs/MISSING_APIS.md` for the current remainder.

