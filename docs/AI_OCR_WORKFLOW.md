# PakHealth AI — OCR and report extraction workflow

The imported backend does not run a separate OCR engine. `backend/app/services/ai/gemini_service.py` sends the uploaded PDF or image to Google Gemini through `google-genai` and asks for structured JSON matching `MedicalReportExtraction`.

Model name in `backend/app/services/ai/client.py`: `gemini-3.5-flash-lite`.

This workflow is a synthetic demonstration. Do not upload real identifiable patient documents.

## Step 1 — Upload

Frontend backend mode sends `multipart/form-data` to `POST /api/ai/extract-report`.

- Field name: `file`
- Accepted types: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`
- Maximum size: 15 MB
- The client does not set `Content-Type` manually for FormData

The backend checks:

1. Authenticated user
2. Patient role
3. Declared content type
4. Empty file
5. 15 MB limit
6. File signature versus declared type
7. `AI_DEMO_MODE`
8. Designated demo patient (`profiles.is_demo`)

Invalid files, mismatched signatures, and oversized files are rejected in the offline API tests. Live Gemini extraction has not been verified in this workspace.

## Step 2 — Extraction

Gemini is asked to transcribe visible text and extract:

- `document_type`
- `full_text`
- `patient_name`
- `report_date`
- `facility_name`
- `lab_results[]`: `test_name`, `result`, `unit`, `reference_range`, `reported_flag`, `source_text`
- `medications[]`: `name`, `strength`, `dosage`, `route`, `frequency`, `duration`
- `other_fields[]`
- `uncertain_items[]`

The service is instructed not to invent missing values, diagnose, or recommend treatment. The UI treats the result as a draft and preserves uncertain items.

`record_mapper.build_draft_payload` maps the extraction into a proposed medical record and lab rows. It does not insert the medical record.

The draft is stored in `ai_demo_report_drafts` with a 30-minute expiry. The uploaded binary is not stored.

## Step 3 — Review

The scanner shows:

- Local file preview from the browser. This preview is not a stored backend document.
- Extracted medicines, dosage, frequency, duration
- Lab names, values, units, reference ranges, reported flags
- Uncertain items

The backend extraction schema has no diagnosis field. The UI does not invent one.

## Step 4 — Patient confirmation

`POST /api/ai/review-report` with `MedicalReportReview`:

- `draft_id`
- reviewed document fields
- `lab_results`
- `medications`
- `patient_confirmed: true`

`confirm_ai_demo_report` checks demo eligibility, draft ownership, expiry, and single use, then saves:

- one `medical_records` row with `verification_status = pending`
- related `lab_results`
- an audit log
- `consumed_at` on the draft

Medications stay in medical-record JSON. Prescription tables are not written by this workflow.

Patient confirmation is **not** doctor verification.

Expired drafts and repeated confirmation are rejected by the confirmation function. Those paths are covered by existing persistence tests and still need a live re-check.

## Step 5 — Doctor verification

Doctors can now:

1. Load pending records from `GET /api/doctors/pending-records` or the patient pending list
2. Inspect `GET /api/medical-records/{record_id}`
3. Verify with `POST /api/medical-records/{record_id}/verify`
4. Reject with `POST /api/medical-records/{record_id}/reject`

A doctor cannot verify a record they created. Already verified records cannot be verified again. Specific History review requires consent. Patient history shows verified records on the timeline after doctor verification.

## Other AI endpoints

- `POST /api/ai/summarize-history` — patient-supplied synthetic records, not saved
- `POST /api/ai/detect-alerts` — flag and range indicators only, not saved
- `POST /api/ai/assistant` — answers from supplied records; Roman Urdu is not a separate contract
- `POST /api/safety/.../evaluate` — deterministic rules, not Gemini

## Documentation limitations

- Drafts expire after 30 minutes
- Draft confirmation is single use
- Original document binaries are not stored
- Permanent original-document access is not available
- Live Gemini success was not claimed from mocked tests
- Do not upload real patient reports to Gemini
- API keys stay on the backend
