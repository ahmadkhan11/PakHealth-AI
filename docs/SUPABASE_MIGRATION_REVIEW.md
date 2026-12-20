# PakHealth AI — Supabase migration review

Date: 2026-12-20  
Scope: fresh **non-production** project only  
Migrations applied: **no**  
Production database accessed: **no**

This review inspects the six SQL files in `supabase/migrations/`. It does not apply them.

## Verdict

The six migrations are **safe to apply, in filename order, to a fresh non-production Supabase project**.

They are **not** production-ready. The backend uses the Supabase service-role client, which bypasses Row Level Security. Enabling RLS and revoking browser roles reduces direct table access; it does not authorize FastAPI routes.

Do not apply these files until the project owner gives explicit approval.

## Ordering and dependencies

| Order | File | Depends on | Purpose |
| --- | --- | --- | --- |
| 1 | `202612190001_initial_schema.sql` | `auth.users` | Core tables, constraints, first indexes, RLS enablement, grants |
| 2 | `202612190002_healthcare_indexes.sql` | 001 tables | Extra and duplicate indexes |
| 3 | `202612190003_ai_demo_record_persistence.sql` | 001 `profiles`, `patients`, `medical_records`, `lab_results`, `audit_logs` | `profiles.is_demo` and atomic AI save function |
| 4 | `202612190004_ai_demo_report_drafts.sql` | 003 save function | Draft table, 30-minute expiry, single-use confirm function |
| 5 | `202612190005_healthcare_schema_fixes.sql` | 001 `allergies`, `emergency_tokens` | Allergy `unknown` severity; atomic token consume |
| 6 | `202612190006_workflow_completion.sql` | 005 consume function | Reject metadata, emergency contact, consume timestamps |

Apply 001 through 006 in that order. Migration 006 replaces `consume_emergency_token` created in 005. Applying 006 before 005 still works on a fresh database because 006 uses `CREATE OR REPLACE`, but the documented order should be followed.

None of the files create down-migrations.

## Tables and columns

### Created in 001

- `profiles`: `id` (FK `auth.users`, cascade), `full_name`, `role` (`patient|doctor|paramedic|admin`), timestamps
- `patients`: `id`, unique `profile_id` (restrict), unique `cnic_lookup_hash`, `cnic_last4` (4 digits), optional `blood_group`, `date_of_birth`
- `medical_records`: patient FK cascade, `history_layer` (`general|specific`), category, title, description, JSON `record_data`, `source_type`, optional document path, `verification_status` (`pending|verified|rejected`), `created_by`, `verified_by`, `verified_at`, dates
- `vital_readings`, `allergies`, `prescriptions`, `prescription_items`, `lab_results`
- `doctor_patient_consents`: unique `(patient_id, doctor_profile_id)`
- `emergency_tokens`: unique `token_hash`, nullable `expires_at`, `revoked_at`
- `safety_alerts`, `audit_logs`

### Added later

- 003: `profiles.is_demo BOOLEAN NOT NULL DEFAULT FALSE`
- 004: `ai_demo_report_drafts` with `extraction`, `expires_at` default now + 30 minutes, `consumed_at`
- 006: `medical_records.rejected_by`, `rejected_at`, `rejection_reason`
- 006: `patients.emergency_contact_name`, `emergency_contact_relation`, `emergency_contact_phone`
- 006: `emergency_tokens.consumed_at`, `consumed_by`

Full CNIC is not stored. Emergency contact values are stored in plaintext after 006.

## Foreign keys and constraints

Checked and consistent:

- Profile IDs match Auth user IDs
- Patient profile deletion is restricted, so a patient row must be removed before the profile
- Clinical child rows cascade from `patients`
- `audit_logs.patient_id` references `patients(id)` **without** `ON DELETE CASCADE`. Deleting a patient requires deleting that patient's audit rows first
- Consent uniqueness prevents duplicate doctor-patient consent rows
- Lab rows require a numeric or text value
- Draft `expires_at > created_at`
- Role, history layer, verification status, vital type, and blood group checks

Gaps that are not apply-blockers:

- `emergency_tokens.expires_at` is nullable, but `consume_emergency_token` requires `expires_at > NOW()`. A token with a null expiry can never be consumed. The API always sets an expiry.
- `medical_records.created_by` / `verified_by` and several other actor FKs do not cascade. That is acceptable for auditability.
- Reject currently also writes `verified_by` / `verified_at` in application code. The schema allows that; it is semantically confusing, not invalid.

## Indexes

001 creates patient/date, layer, vitals, allergies, labs, consent, and safety indexes.

002 repeats some of those indexes under the same or different names and adds:

- verification/layer index
- prescription indexes
- emergency hash index
- unique hash index

All 002 statements use `IF NOT EXISTS`. Duplicate indexes are redundant, not conflicting. `token_hash` is already `UNIQUE` in 001; the extra unique index is harmless.

006 adds partial index `idx_medical_records_pending`.

## RLS policies

Every clinical table enables RLS. **No RLS policies are defined.**

001 and 004 then:

- `REVOKE ALL` from `anon` and `authenticated`
- `GRANT ALL` to `service_role`

004 also revokes draft-table access from `PUBLIC`.

Implications:

- Browser clients using the publishable key should not read or write these tables
- The FastAPI backend uses `SUPABASE_SECRET_KEY` and **bypasses RLS**
- Authorization therefore lives in application code, not in policies
- A leaked secret key would expose the database regardless of RLS
- Missing policies are acceptable only while browser roles remain revoked and the secret key stays backend-only

Do not treat “RLS enabled” as proof that a service-role backend is secure.

## Emergency token security

- Raw tokens are generated in FastAPI and stored only as SHA-256 hashes
- Consume is atomic: one `UPDATE ... WHERE revoked_at IS NULL AND expires_at > NOW()`
- Concurrent consume attempts can succeed only once
- 005 consume sets `revoked_at`
- 006 consume also sets `consumed_at`, which lets the API distinguish reuse from patient revocation
- 006 adds `consumed_by`, but neither the SQL function nor the current API writes that column
- Functions are `SECURITY DEFINER` with a fixed `search_path`, revoked from `PUBLIC`/`anon`/`authenticated`, and executable by `service_role` only

Until 006 is applied, reused and revoked tokens share `revoked_at`, so the API may report reuse as revocation.

## Consent enforcement

The schema stores consent; it does not enforce it. There is no RLS policy and no SQL function that checks `doctor_patient_consents`. FastAPI must enforce Specific History consent on every privileged read.

The unique consent row can be re-granted by upsert. Revocation sets `specific_history_access = false` and `revoked_at`.

## Medical record verification and rejection

001 already allows `verification_status = rejected`. 006 adds reject metadata. Application reject still works without 006 by falling back to status-only updates.

There is no database trigger that prevents a doctor from verifying their own record. That rule is application-only.

## Audit log coverage

003/004 write `ai_demo_medical_record_confirmed` inside the confirm transaction.

Most other audit rows are written by FastAPI after the business write. `audit_logs` has no RLS policies; protection is revoke-plus-service-role.

Schema-level gaps:

- `audit_logs.patient_id` is nullable, which is required for failed emergency attempts that never resolve a patient
- There is no append-only protection; `service_role` can update or delete audit rows
- Login, registration, and staff creation are not required by schema to write audit rows

## AI draft expiry and single-use protection

004 is the strongest database control in this set:

- Drafts expire after 30 minutes
- Confirm locks the draft `FOR UPDATE`
- Confirm requires matching patient, unexpired, unconsumed
- Save happens first; `consumed_at` is set only after successful persistence
- Direct execute of `save_confirmed_ai_demo_report` is revoked from `service_role` after 004
- `confirm_ai_demo_report` remains `SECURITY DEFINER`, so it can still call the inner save function
- Both functions re-check `role = patient` and `is_demo = true`

Expired drafts are not automatically deleted. They remain until cleaned up.

## CNIC hashing and privacy

001 stores `cnic_lookup_hash` and `cnic_last4` only. The hash algorithm is application-side HMAC-SHA256 keyed by `CNIC_HASH_SECRET`. The database cannot detect a weak or rotated secret. Rotating `CNIC_HASH_SECRET` after patients exist breaks lookup uniqueness for those rows.

API responses return last4 only. There is no public CNIC lookup endpoint.

## Emergency contact storage

Emergency contact columns exist only after 006. They are nullable plaintext. The backend falls back to the original patient columns if 006 is missing, so profile reads still work, but contact values will be absent.

There is currently no API that writes emergency contact fields. Live tests can observe null contact data until a controlled SQL update or a later write path exists.

## Duplicate, conflicting, or unsafe changes

| Finding | Severity | Apply blocker? |
| --- | --- | --- |
| 002 duplicates several 001 indexes | Low | No |
| RLS enabled with zero policies | High residual risk if browser grants return | No, if grants stay revoked and the secret key stays backend-only |
| Service-role backend bypasses RLS | High | No for a non-production demo; must be stated |
| `SECURITY DEFINER` functions trust `p_actor_profile_id` supplied by the backend | Medium | No, while execute remains service-role only |
| 006 does not populate `consumed_by` | Low | No |
| `audit_logs` blocks patient delete | Medium for cleanup | No |
| No down-migrations | Medium operational | No |
| 006 comment says do not apply without approval | Process | Yes, until approved |

No migration drops a table or weakens an existing check. 005 widens allergy severity to include `unknown`, matching the API.

## Rollback considerations

There are no reverse scripts. A rollback on a fresh unused project can drop the new objects. A rollback after data exists must export first.

Suggested reverse order if a non-production project must be undone:

1. Restore the 005 `consume_emergency_token` function if 006 is removed
2. Drop 006 columns and `idx_medical_records_pending`
3. Drop `consume_emergency_token` if removing 005
4. Drop `confirm_ai_demo_report` and `ai_demo_report_drafts` if removing 004
5. Restore execute on `save_confirmed_ai_demo_report` only if 004 is removed and 003 remains
6. Drop `save_confirmed_ai_demo_report` and `profiles.is_demo` if removing 003
7. Drop 002 extra indexes if desired
8. Drop 001 tables only on an empty non-production project

Do not roll back a database that already stores reject reasons, emergency contacts, or consumed tokens without exporting those values.

## Fresh-project apply checklist

1. Confirm the Supabase project is non-production
2. Obtain explicit approval
3. Run 001, then 002, 003, 004, 005, 006 in the SQL editor
4. Confirm tables, functions, and revoked browser grants
5. Bootstrap the first admin out of band
6. Keep `SUPABASE_SECRET_KEY` in `backend/.env` only

These migrations were **not** applied during this review.
