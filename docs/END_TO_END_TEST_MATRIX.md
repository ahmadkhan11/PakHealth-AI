# PakHealth AI — End-to-end test matrix

Use synthetic accounts and synthetic documents only. Do not run destructive tests against production.

Automated coverage in this repository is mocked or offline unless `PAKHEALTH_LIVE_TESTS=1` is set against a non-production project.

## Patient

| Case | Expected | Automated now | Live required |
| --- | --- | --- | --- |
| Registration | Patient account created; CNIC stored as hash + last4 | Schema/unit only | Yes |
| Login | Access and refresh tokens returned | Mocked auth tests | Yes |
| Profile | Last4, blood group, DOB; no full CNIC | `test_patient_profile_returns_last4_only` | Yes |
| Medical history | Own records including pending | Frontend mapping | Yes |
| Add record | Saved as pending | Handler exists | Yes |
| Add allergy | Active allergy stored | Handler exists | Yes |
| Add vitals | Reading stored | Handler exists | Yes |
| Add lab result | Lab stored against own record | Handler exists | Yes |
| Consent grant and revoke | Specific History access changes immediately | Handler exists | Yes |
| Report extraction and confirmation | Pending record, not doctor-verified | AI API mocks | Yes, synthetic file only |
| Emergency token generation | Raw token returned once | Handler exists | Yes |

## Doctor

| Case | Expected | Automated now | Live required |
| --- | --- | --- | --- |
| Login | Doctor role from `profiles` | Mocked | Yes |
| Patient chart access | General history without consent; specific with consent | Existing access helper | Yes |
| Consent enforcement | Specific pending review blocked without consent | `test_specific_pending_requires_consent` | Yes |
| Pending-record queue | Pending records listed | Handler + frontend queue | Yes |
| Record review | Extracted details visible | Frontend review screen | Yes |
| Verify record | `verified_by`, `verified_at`, `verified`; audit written | `test_verify_success_writes_audit` | Yes |
| Reject record | Status `rejected`; cannot verify afterwards | `test_reject_pending_record` | Yes |
| Self-verify blocked | 403 | `test_verify_blocks_self_created_record` | Yes |
| Re-verify blocked | 409 | `test_verify_blocks_already_verified` | Yes |
| Prescription creation | Linked record must be verified | Handler exists | Yes |
| Emergency token consumption | Minimum summary; token consumed | Emergency tests | Yes |

## Paramedic

| Case | Expected | Automated now | Live required |
| --- | --- | --- | --- |
| Login | Paramedic role | Mocked | Yes |
| Emergency token consumption | Allowed | `test_paramedic_can_consume_emergency_token` | Yes |
| Restricted emergency summary | No Specific History | Response flags | Yes |
| Ordinary medical-history access | Rejected | Role checks | Yes |

## AI

| Case | Expected | Automated now | Live required |
| --- | --- | --- | --- |
| Synthetic report extraction | Draft only | AI API mocks | Yes, synthetic file |
| Patient review | Editable draft | Frontend scanner | Yes |
| Confirmation | Pending record + labs | Persistence tests | Yes |
| History summary | Patient-only, not saved | AI API mocks | Yes |
| Lab indicators | Flag/range alerts | AI service tests | Yes |
| Assistant | Patient-only | AI API mocks | Yes |
| Allergy conflict | Positive/negative/inactive cases | `test_safety_rules.py` | Yes |
| Renal medication risk | Positive and missing-history cases | `test_safety_rules.py` | Yes |
| HbA1c trend | Worsening, equal, missing | `test_safety_rules.py` | Yes |
| Drug interaction | Both drugs vs single drug | `test_safety_rules.py` | Yes |

## Security

| Case | Expected | Automated now | Live required |
| --- | --- | --- | --- |
| Unauthenticated requests | 401 | Auth and AI tests | Yes |
| Patient accessing another patient's data | 403 | Access helper | Yes |
| Doctor without consent | Specific History hidden | Access helper | Yes |
| Revoked consent | Specific History removed | Consent helper | Yes |
| Patient attempting doctor operations | 403 | Pending-list and staff tests | Yes |
| Paramedic attempting ordinary history | 403 | Role checks | Yes |
| Expired emergency tokens | Distinct expired message | Emergency tests | Yes |
| Reused emergency tokens | Already-used message | Emergency tests | Yes |
| Expired AI drafts | Confirmation rejected | Persistence function | Yes |
| Repeated AI draft confirmation | Single-use rejection | Persistence function | Yes |
| Invalid / oversized / mismatched files | 415 or 413 | AI API tests | Yes |

## How to run

Offline:

```powershell
$env:PYTHONPATH = (Resolve-Path .\backend).Path
.\.venv\Scripts\python.exe -m pytest .\backend\tests -v
```

Live, only after approval, credentials, and migrations:

```powershell
$env:PAKHEALTH_LIVE_TESTS = "1"
$env:PAKHEALTH_NON_PRODUCTION = "1"
.\.venv\Scripts\python.exe -m pytest .\backend\tests\test_live_integration.py -v
```

Gemini live tests also require `PAKHEALTH_LIVE_GEMINI=1`. See `docs/LIVE_TEST_READINESS.md`.

Current workspace result: live tests skipped because `PAKHEALTH_LIVE_TESTS` is unset and `backend/.env` still has placeholder Supabase values. Live tests have not been run.
