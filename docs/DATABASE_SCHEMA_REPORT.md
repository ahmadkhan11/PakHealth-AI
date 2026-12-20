# PakHealth AI — Database schema report

Migrations were inspected and **not executed**. Apply them only after explicit approval, in this order:

1. `supabase/migrations/202612190001_initial_schema.sql`
2. `supabase/migrations/202612190002_healthcare_indexes.sql`
3. `supabase/migrations/202612190003_ai_demo_record_persistence.sql`
4. `supabase/migrations/202612190004_ai_demo_report_drafts.sql`
5. `supabase/migrations/202612190005_healthcare_schema_fixes.sql`
6. `supabase/migrations/202612190006_workflow_completion.sql` — new, unapplied

## Tables

| Table | Purpose |
| --- | --- |
| `profiles` | App user linked to `auth.users`. Roles: patient, doctor, paramedic, admin. Later migration adds `is_demo`. |
| `patients` | Patient row, CNIC HMAC, last4, blood group, date of birth. Migration 006 adds emergency-contact columns. |
| `medical_records` | Dual-layer history, JSON `record_data`, verification status. Migration 006 adds reject metadata. |
| `vital_readings` | Typed vital values |
| `allergies` | Allergen, reaction, severity, active flag |
| `prescriptions` | Doctor-created prescription header linked to a verified record |
| `prescription_items` | Medicines on a prescription |
| `lab_results` | Lab values linked to a medical record |
| `doctor_patient_consents` | Per-doctor Specific History consent |
| `emergency_tokens` | Hashed one-time emergency tokens. Migration 006 adds `consumed_at` and `consumed_by`. |
| `safety_alerts` | Alert table now written by the safety evaluation APIs |
| `audit_logs` | Action audit trail |
| `ai_demo_report_drafts` | 30-minute synthetic extraction drafts |

## Migration 006 — reason, objects, rollback

Reason: rejection reasons, emergency contact, and consumed-versus-revoked token state were not in the original schema.

Affected objects:

- `medical_records.rejected_by`, `rejected_at`, `rejection_reason`
- `patients.emergency_contact_name`, `emergency_contact_relation`, `emergency_contact_phone`
- `emergency_tokens.consumed_at`, `consumed_by`
- partial index `idx_medical_records_pending`
- replacement of `consume_emergency_token` so consumption also sets `consumed_at`

RLS: no new tables. Existing RLS remains enabled. The backend still uses the service-role client and must enforce authorization in application code.

Security implications:

- Emergency contact is returned only on authorized profile or emergency-token paths
- Full CNIC is still not stored in readable form
- Token consume remains atomic and service-role only

Rollback considerations:

- Dropping the new columns loses reject reasons, emergency contacts, and consume timestamps
- Restoring the previous `consume_emergency_token` function is required if 006 is rolled back
- Do not roll back on a database that already stored values in the new columns without exporting them first

Until 006 is applied, reject still sets `verification_status = rejected`, and emergency contact is omitted.

## Keys, indexes, constraints

- UUID primary keys
- `patients.profile_id` unique
- `patients.cnic_lookup_hash` unique
- Consent unique on `(patient_id, doctor_profile_id)`
- Emergency `token_hash` unique
- Lab rows require numeric or text value
- Record verification status: pending, verified, rejected
- Indexes on patient/date, layer, verification, vitals, allergies, labs, prescriptions, emergency hash

## RLS and grants

All listed tables enable RLS. Direct `anon` and `authenticated` access is revoked. `service_role` is granted table access. The FastAPI backend uses the secret key and must never expose it to React.

Draft table access is revoked from browser roles. Confirmation and emergency-consume functions are executable by `service_role` only.

Because the backend bypasses RLS, every route re-checks role, ownership, and Specific History consent.

## SQL functions

- `save_confirmed_ai_demo_report` — atomic record + lab persistence
- `confirm_ai_demo_report` — validates and consumes a draft, then saves
- `consume_emergency_token` — atomic one-time consume of an unexpired token

## Remaining schema gaps

- AI workflow writing `prescriptions` / `prescription_items`
- Stored original documents
- Persisted AI summaries
- Dedicated interaction or allergy-conflict history tables
- Profile write columns for phone and city

## Migration checklist

1. Review each SQL file in a non-production Supabase project
2. Confirm the project is not production
3. Apply migrations in numerical order after approval
4. Create synthetic demo users and set `is_demo = true` only for those accounts
5. Create at least one admin profile before using `/api/auth/staff`
6. Put real secrets only in `backend/.env`
7. Do not run migrations from this integration unless the project owner approves
