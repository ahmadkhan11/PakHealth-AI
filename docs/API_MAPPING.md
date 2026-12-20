# PakHealth AI — API mapping

This mapping is taken from the FastAPI route handlers, Pydantic schemas, and frontend services. OpenAPI path presence is not treated as proof that a workflow is complete.

Base URL: `http://127.0.0.1:8000`  
Auth header when required: `Authorization: Bearer <access_token>`  
OpenAPI: `/docs` and `/openapi.json`

Classification:

- **A** Implemented and connected
- **B** Implemented but needs live configuration or testing
- **C** Partially implemented
- **D** Missing
- **E** Requires additional schema

Live success still depends on a non-production Supabase project and applied migrations.

## Health

| Method | URL | Auth | Roles | Notes | Class |
| --- | --- | --- | --- | --- | --- |
| GET | `/` | No | Public | Service identity | B |
| GET | `/health` | No | Public | Process health | B |
| GET | `/health/database` | No | Public | Reads `profiles` | B |

## Authentication

| Method | URL | Auth | Roles | Notes | Class |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/login` | No | Public | Returns access and refresh tokens | B |
| POST | `/api/auth/refresh` | No | Public | Exchanges `refresh_token` with Supabase Auth | B |
| POST | `/api/auth/logout` | Yes | Any signed-in role | Calls Supabase `/auth/v1/logout` for the current access token | B |
| POST | `/api/auth/password-reset` | No | Public | Requests Supabase recover email. Does not accept a new password | B |
| POST | `/api/auth/staff` | Yes | admin | Creates doctor or paramedic accounts | B |
| GET | `/api/auth/me` | Yes | Any signed-in role | Returns `id`, `full_name`, `role` | B |

Public registration remains patient-only. Ordinary users cannot choose a doctor or paramedic role.

## Profiles and directory

| Method | URL | Auth | Roles | Notes | Class |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/patients/me/profile` | Yes | patient | Name, CNIC last4, blood group, DOB, emergency contact if stored | B |
| GET | `/api/doctors/patients/{patient_id}/profile` | Yes | doctor | Demographics. Emergency contact only with consent | B |
| GET | `/api/doctors/directory` | Yes | patient | Doctor `profile_id` and `full_name` only | B |
| GET | `/api/patients/me/consents` | Yes | patient | Active and revoked consent rows | B |

Full CNIC values are not returned.

## Patients and consent

| Method | URL | Auth | Roles | Notes | Class |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/patients/register` | No | Public | Patient only | B |
| GET | `/api/patients/me/timeline` | Yes | patient | Verified records by layer | B |
| POST | `/api/patients/me/consents/{doctor_profile_id}` | Yes | patient | Grant Specific History | B |
| DELETE | `/api/patients/me/consents/{doctor_profile_id}` | Yes | patient | Revoke Specific History | B |
| GET | `/api/doctors/patients/{patient_id}/timeline` | Yes | doctor | Specific History requires consent | B |

## Medical records

| Method | URL | Roles | Notes | Class |
| --- | --- | --- | --- | --- |
| POST | `/api/medical-records/me` | patient | Creates `pending` | B |
| POST | `/api/medical-records/patients/{patient_id}` | doctor | Consent required; creates `pending` | B |
| GET | `/api/medical-records/me` | patient | Includes pending and rejected | B |
| GET | `/api/medical-records/patients/{patient_id}` | doctor | Verified only; general only without consent | B |
| GET | `/api/medical-records/patients/{patient_id}/pending` | doctor | Pending queue for one patient | B |
| GET | `/api/doctors/pending-records` | doctor | Pending records for currently consenting patients | B |
| GET | `/api/doctors/patients/{patient_id}/pending-records` | doctor | Same as patient pending list | B |
| GET | `/api/medical-records/{record_id}` | patient or doctor | Specific records require consent for doctors | B |
| POST | `/api/medical-records/{record_id}/verify` | doctor | Sets `verified_by`, `verified_at`, `verification_status` | B |
| POST | `/api/medical-records/{record_id}/reject` | doctor | Sets `rejected`. Reject metadata needs migration `202612190006` | B/E |

Verify and reject rules:

- Doctor cannot review a record they created
- Already verified or rejected records return 409
- Specific History requires active consent
- General History can be reviewed without Specific History consent
- Actions are written to `audit_logs`

## Vitals, allergies, labs, prescriptions

| Method | URL | Roles | Consent | Class |
| --- | --- | --- | --- | --- |
| POST/GET | `/api/vitals/me` | patient | own | B |
| POST/GET | `/api/vitals/patients/{patient_id}` | doctor | required | B |
| POST/GET | `/api/allergies/me` | patient | own | B |
| POST/GET | `/api/allergies/patients/{patient_id}` | doctor | required | B |
| PATCH | `/api/allergies/{allergy_id}` | patient or doctor | required | B |
| POST/GET | `/api/lab-results/me` | patient | own | B |
| POST/GET | `/api/lab-results/patients/{patient_id}` | doctor | required | B |
| POST | `/api/prescriptions/patients/{patient_id}` | doctor | required; linked record must be verified | B |
| GET | `/api/prescriptions/me` | patient | own | B |
| GET | `/api/prescriptions/patients/{patient_id}` | doctor | required | B |

## Emergency

| Method | URL | Roles | Notes | Class |
| --- | --- | --- | --- | --- |
| POST | `/api/emergency/me/tokens` | patient | One-time token, hash stored | B |
| DELETE | `/api/emergency/me/tokens/{token_id}` | patient | Revoke unused token | B |
| POST | `/api/emergency/access` | doctor or paramedic | Minimum emergency summary only | B |

Emergency consume returns identity, blood group, date of birth, active allergies, critical allergies, general verified critical-condition titles, recent vitals, and emergency contact when migration `202612190006` is applied. Specific History is not returned. Failed attempts are audited. Distinct messages exist for invalid, expired, revoked, and already-used tokens. There is no public CNIC lookup.

## Safety rules

| Method | URL | Roles | Notes | Class |
| --- | --- | --- | --- | --- |
| POST | `/api/safety/me/evaluate` | patient | Deterministic ruleset `pakhealth-demo-safety-v1` | B |
| POST | `/api/safety/patients/{patient_id}/evaluate` | doctor | Consent required | B |
| GET | `/api/safety/me/alerts` | patient | Reads `safety_alerts` | B |
| GET | `/api/safety/patients/{patient_id}/alerts` | doctor | Consent required | B |

Rules are separate from Gemini:

1. Penicillin allergy + penicillin-group medicine
2. Kidney history + renal-review medicine
3. Rising chronological HbA1c
4. Warfarin + aspirin

Alerts include severity, rule identifier, evidence, source record IDs, and a clinician-review disclaimer. Persistence uses the existing `safety_alerts` table.

## AI — patient, `AI_DEMO_MODE=true`

| Method | URL | Notes | Class |
| --- | --- | --- | --- |
| POST | `/api/ai/extract-report` | PDF/JPEG/PNG/WebP, 15 MB, signature check, demo patient | B |
| POST | `/api/ai/review-report` | Patient confirmation saves a **pending** record | B |
| POST | `/api/ai/summarize-history` | Patient only, not saved | B |
| POST | `/api/ai/detect-alerts` | Flag and range indicators, not saved | B |
| POST | `/api/ai/assistant` | Patient only | B |

Patient confirmation is not doctor verification. Original uploaded files are not stored. AI medications stay in record JSON.

## Frontend consumption summary

| Frontend feature | Backend endpoint | Mode |
| --- | --- | --- |
| Login / restore / refresh | `/api/auth/login`, `/api/auth/me`, `/api/auth/refresh` | Backend |
| Logout | `/api/auth/logout` then local session clear | Backend |
| Password reset request | `/api/auth/password-reset` | Backend |
| Patient register | `/api/patients/register` | Backend |
| Patient profile | `/api/patients/me/profile` | Backend |
| Patient history | records, allergies, labs, vitals, prescriptions | Backend |
| Doctor chart | timeline, profile, verified + pending records | Backend |
| Consent | directory, list, grant, revoke | Backend |
| Scanner extract/confirm | `/api/ai/extract-report`, `/api/ai/review-report` | Backend |
| Doctor verify/reject | pending queue + verify/reject | Backend |
| Safety rules | `/api/safety/.../evaluate` | Backend |
| Lab indicators | `/api/ai/detect-alerts` | Backend |
| History summary / assistant | patient AI routes | Backend |
| Emergency token | create as patient; consume as doctor or paramedic | Backend |
| Demo login, OTP, CNIC lookup, scripted safety | Mock services | Demo only |
