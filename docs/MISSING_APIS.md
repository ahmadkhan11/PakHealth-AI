# PakHealth AI — Missing, partial, and blocked APIs

No fake endpoints were added to make the frontend look fully integrated.

## A. Implemented and connected in backend mode

These handlers exist and the React client calls them when `VITE_DATA_MODE=backend`. Live success still depends on Supabase configuration and applied migrations.

- Login, refresh, logout request, password-reset request, `/api/auth/me`
- Patient registration
- Patient and doctor profile reads
- Doctor directory and consent list/grant/revoke
- Patient and doctor timelines
- Medical record create/list, pending queue, record detail, verify, reject
- Vitals, allergies, lab results, prescriptions
- Emergency token create/revoke and doctor/paramedic consume
- Deterministic safety evaluation and alert listing
- AI extract, review, summarize, detect-alerts, assistant — when AI demo mode and credentials are configured

## B. Implemented but needs configuration or testing

- All authenticated routes need a real non-production Supabase project, JWKS URL, and applied migrations
- AI routes need `AI_DEMO_MODE=true`, `GEMINI_API_KEY`, and `profiles.is_demo = true`
- Password-reset email delivery depends on Supabase Auth email settings
- Staff registration requires an administrator account
- Reject metadata and emergency-contact fields need migration `202612190006`
- CORS must include the Vite origin
- Offline tests do not prove live Supabase or Gemini behavior
- Python 3.12.10 is installed here. Source notes ask for 3.14. Offline tests passed on 3.12.10

## C. Partially implemented

| Gap | Evidence | Frontend handling |
| --- | --- | --- |
| Doctor brief | `summarize-history` remains patient-only | Doctor brief screen reports the limitation |
| Profile writes | Profile GET exists; no PATCH for blood group or emergency contact | Settings still updates the browser session only |
| Password completion | Reset request exists; this app does not host the Supabase recovery form | User completes reset from the email link |
| Emergency contact | Returned only after migration `202612190006` | Card shows “Not recorded” until the columns exist |
| Doctor-wide pending queue | Lists pending records only for patients with active consent | Doctor can still open a patient by UUID and load that patient's pending general records |
| Alert acknowledgement | Alerts can be listed; no acknowledge/resolve API | Backend-mode “Mark reviewed” remains a local UI action |

## D. Still missing

- Public or authenticated CNIC lookup
- Dedicated Roman Urdu endpoint
- Document download for uploaded scans
- Doctor-facing AI summary endpoint
- In-app password update after the recovery email
- Administrator UI for staff registration
- Patient search by name

## E. Schema still unused or incomplete

| Need | Current schema | Gap |
| --- | --- | --- |
| AI prescriptions as rows | `prescriptions`, `prescription_items` exist | AI review stores medications in `medical_records.record_data` only |
| Stored original documents | `source_document_path` exists | Extraction does not store the uploaded file |
| AI summary persistence | None | Summaries are not saved |
| Drug interaction records | None | Rules evaluate current chart data only |
| Reject metadata | `rejected` status exists | `rejected_by`, `rejected_at`, `rejection_reason` need migration `202612190006` |
| Emergency contact | Not in original `patients` table | Added in unapplied migration `202612190006` |

## Clinical safety scenarios

| Scenario | Backend support |
| --- | --- |
| Penicillin allergy + Amoxicillin | Implemented as `PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1` |
| Kidney disease + medication renal risk | Implemented as `PH-SAFE-RENAL-MEDICATION-v1` |
| HbA1c deterioration | Implemented as `PH-SAFE-HBA1C-TREND-v1` |
| Warfarin + Aspirin interaction | Implemented as `PH-SAFE-DDI-WARFARIN-ASPIRIN-v1` |
| Reported abnormal flag | Implemented in `detect-alerts` |
| Value below/above supplied range | Implemented in `detect-alerts` |

These rules are demonstration rules. They are not clinically validated decision support.

## Security requirements still open for live testing

- Specific History consent is enforced on doctor reads and Specific pending review
- Revocation must be re-tested live after migrations
- Emergency access is not a public CNIC search
- AI extraction must stay limited to synthetic demo accounts
- Frontend route guards are not a substitute for backend authorization
- Service-role access bypasses RLS, so every new route keeps application-level checks
