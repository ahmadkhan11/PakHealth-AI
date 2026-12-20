# PakHealth AI — Security and authorization review

Date: 2026-12-20  
Scope: FastAPI routes that use the privileged Supabase client  
Live verification: **not performed**

The backend client in `backend/app/database/client.py` uses `SUPABASE_SECRET_KEY`. That client bypasses RLS. Every route below was reviewed against application checks, not against database policies.

Existing security rules were not weakened.

## Control plane

| Control | Where | Notes |
| --- | --- | --- |
| Bearer token | `get_current_user` | Validates the access token with Supabase Auth, then loads `profiles.role` through the service-role client |
| Role gate | `require_role` | Used by healthcare, profile, safety, and AI routes |
| Patient ownership | `ensure_patient_access` | Patients may access only their own `patients.profile_id` |
| Specific History consent | `has_active_consent` | Requires `specific_history_access`, no `revoked_at`, unexpired `expires_at` |
| Demo AI gate | `ensure_demo_patient` | Extract and confirm require `role = patient` and `is_demo = true` |
| Staff creation | `register_staff` | Admin only; public registration always creates a patient |

Frontend route guards are not authorization.

## Route-by-route review

### Authentication

| Route | Auth | Result |
| --- | --- | --- |
| `POST /api/auth/login` | Public | Returns tokens and profile role |
| `POST /api/auth/refresh` | Public with refresh token | Re-loads profile role |
| `POST /api/auth/password-reset` | Public | Does not reveal whether the email exists |
| `POST /api/auth/logout` | Authenticated | Revokes the current access token when Auth accepts it |
| `GET /api/auth/me` | Authenticated | Returns the loaded profile |
| `POST /api/auth/staff` | Authenticated admin | Creates doctor or paramedic only |

Public registration cannot create admin, doctor, or paramedic accounts.

### Patient self-access

These routes require the patient role and resolve the patient from the authenticated profile:

- `GET /api/patients/me/timeline`
- `GET /api/patients/me/profile`
- `GET /api/patients/me/consents`
- `POST/DELETE /api/patients/me/consents/{doctor_profile_id}`
- `GET/POST /api/medical-records/me`
- `GET/POST /api/vitals/me`
- `GET/POST /api/allergies/me`
- `GET/POST /api/lab-results/me`
- `GET /api/prescriptions/me`
- `POST/DELETE /api/emergency/me/tokens`
- `POST /api/safety/me/evaluate`
- `GET /api/safety/me/alerts`

A patient who calls a `/patients/{patient_id}` route for another patient is rejected by `ensure_patient_access`.

Profile responses return `cnic_last4` only.

### Doctor access

| Route | Consent rule |
| --- | --- |
| `GET /api/doctors/patients/{id}/timeline` | General verified history without consent; Specific History only with consent |
| `GET /api/medical-records/patients/{id}` | Same layer split; verified records only |
| `GET /api/medical-records/patients/{id}/pending` | General pending without consent; specific pending only with consent |
| `GET /api/doctors/pending-records` | Only patients with active consent |
| `GET /api/medical-records/{id}` | Specific records require consent; doctors may inspect pending or rejected records they are allowed to see |
| `POST /api/medical-records/{id}/verify` | Doctor only; specific records require consent; cannot review own created record |
| `POST /api/medical-records/{id}/reject` | Same as verify |
| `GET /api/doctors/patients/{id}/profile` | Demographics without consent; emergency contact only with consent |
| Vitals, allergies, labs, prescriptions | Consent required |
| Doctor writes of records, vitals, allergies, labs, prescriptions | Consent required |
| `POST /api/safety/patients/{id}/evaluate` | Consent required |
| `GET /api/safety/patients/{id}/alerts` | Consent required |

Patients receive 403 on doctor pending, verify, reject, and staff routes.

### Paramedic access

`ensure_patient_access` allows only `patient` and `doctor`. Paramedics therefore cannot use ordinary history, timeline, vitals, allergies, labs, prescriptions, or safety routes.

`POST /api/emergency/access` allows `doctor` and `paramedic` only. Patients cannot consume tokens.

The emergency response returns identity, blood group, date of birth, allergies, general verified critical-condition titles, recent vitals, and emergency contact when stored. It sets `specific_history_included: false` and does not return Specific History records.

### AI

All `/api/ai/*` routes require authentication, `AI_DEMO_MODE=true`, and the patient role.

`POST /api/ai/extract-report` and `POST /api/ai/review-report` also require `profiles.is_demo = true`. Confirm uses the single-use draft function and saves records as `pending`.

`summarize-history`, `detect-alerts`, and `assistant` accept client-supplied synthetic payloads. They do not read another patient's chart. They are **not** limited to `is_demo` accounts.

## Required checks

| Requirement | Status |
| --- | --- |
| Patients can only access their own records | Covered |
| Doctors require consent for Specific History | Covered |
| Paramedics can only consume emergency tokens | Covered for clinical data; they can still log in and call `/api/auth/me` |
| Paramedics cannot access normal medical history | Covered |
| Specific History is never returned without consent | Covered on doctor timeline, record list, record detail, and pending list |
| Emergency responses never return Specific History | Covered |
| Patients cannot access doctor operations | Covered |
| Staff creation is admin-only | Covered |
| Verification and rejection restricted to authorized doctors | Covered, with the general-history caveat below |
| AI extraction limited to authorized synthetic demo patients | Covered for extract and confirm |

## Missing or inconsistent authorization checks

These findings are documented. They were not changed in this pass, because the task was review and live-test preparation, and existing product behaviour already treats general history as visible to a doctor who knows the patient UUID.

1. **General history does not require consent or a prior doctor-patient assignment.** Any authenticated doctor who knows a patient UUID can read verified general records, pending general records, and general record details, and can verify or reject general pending records. Specific History remains consent-gated. There is no assignment table.

2. **The doctor-wide pending queue is stricter than per-patient pending access.** The queue lists only consented patients. A doctor who already knows a patient UUID can still open that patient's general pending list without consent.

3. **Doctor safety evaluation loads the full chart, including Specific History, after consent is confirmed.** That is consistent with consent, but it means safety alerts can be derived from specific records. Alert listing also requires consent.

4. **AI summary, alert-detection, and assistant routes are patient-only and demo-mode gated, but not `is_demo` gated.** Extract and confirm are `is_demo` gated.

5. **`consumed_by` is unused.** Token consumption is audited with the actor ID, but the token row does not store the consuming profile.

6. **Emergency contact cannot be written through the API.** After migration 006, stored contact values are returned to the owning patient, to a consented doctor, and in an emergency consume response.

7. **Consent listing computes `active` without checking `expires_at`.** Read-path helpers do check expiry. Grant currently stores `expires_at = null`.

8. **Audit coverage is incomplete.** Consent, record create/verify/reject, emergency token create/revoke/consume, and safety evaluation are audited. Login, registration, staff creation, and most reads are not.

9. **Reject writes `verified_by` and `verified_at`.** Authorization is still doctor-only; the column names are misleading.

10. **Safety persistence previously referenced an undefined `record_ids` set.** That defect would have crashed live safety evaluation when an alert pointed at a real medical record. It was removed during this review. Offline coverage was added in `backend/tests/test_safety_persist.py`.

## Residual service-role risk

If a route omitted `require_role` or `ensure_patient_access`, the service-role client would return the requested rows. The reviewed routes currently include those checks. Live tests must still prove the checks against a real database.

A leaked `SUPABASE_SECRET_KEY` is a full database compromise. RLS will not stop it.

## Authorization verdict

Backend authorization is **sufficient for a first non-production live test** of the documented workflows, provided:

- migrations are applied
- synthetic accounts are used
- Specific History consent remains the gate for specific records
- the general-history doctor access model is accepted for this demo

It is **not** sufficient for a production claim. The general-history UUID access model, unused `consumed_by`, incomplete audit coverage, and service-role blast radius remain open.
