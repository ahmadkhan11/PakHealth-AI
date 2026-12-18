# PakHealth AI frontend QA report

Audit date: 19 December 2026 (Asia/Karachi), against `http://localhost:5173`.

This pass checked the existing frontend. It did not add a backend, OCR, or a live AI service. A test is listed as passed only when it was run in the browser or by the commands at the end of this report.

## Result

43 recorded checks passed. Copy summary ran and stopped on a browser clipboard block. No executed check was left failing. Several checks cover more than one step; the count matches `docs/PAKHEALTH_FRONTEND_QA_RESULTS.json`.

`npm run lint` exited 0. `npm run build` exited 0. `package.json` has no test script, so no automated suite was run.

## Bugs fixed

- Doctor screens could still show specific-history conditions, dialysis wording inside general notes, kidney alerts, briefs, search matches, notifications, and sidebar counts after the patient hid Specific History. Those surfaces now filter or redact that layer. Turning access off also drops the stored brief so the old specific summary does not stay on screen.
- Verify & Sign could be repeated. A lock and the existing commit guard now stop a second timeline row, and the button changes to Already verified.
- Uploads now reject anything that is not JPG, JPEG, PNG, or PDF, and anything over 2 MB, including when the browser type is missing and only the extension is known.
- Export PDF and Play readout render only while those settings are on.
- A scan verified after local midnight was saved with the UTC date. Verified scans now use the local calendar date. The aspirin record verified before this fix remains 18 December 2026. The JPG verified after the fix is 19 December 2026.
- Cardiac, kidney, and dialysis records were explained with the generic diagnosis template. They now use the matching Roman Urdu template.
- The shared table CSV download created an object URL and did not revoke it. It now revokes the URL after the click. PakHealth scanner previews use data URLs.

## Tests performed

### Authentication

Passed:

- Signed-out visit to `/doctor/overview` redirected to `/auth/login`.
- `doctor@pakhealth.demo` with `wrong-password` showed "Password does not match this demo account."
- Typed `Demo@123` login for `patient@pakhealth.demo`, `doctor@pakhealth.demo`, and `paramedic@pakhealth.demo` opened the patient overview, doctor overview, and emergency home.
- Log out cleared the stored session and returned to the login page.
- Doctor and paramedic sessions were still signed in after a full reload.
- With Remember unchecked, the patient session was absent from `localStorage`, present in `sessionStorage`, still signed in after reload of the same tab, and absent in a new tab.
- Profile role buttons switched patient, doctor, and paramedic without wiping chart data.
- A doctor opening `/patient/overview` was sent to `/doctor/overview`.
- A paramedic opening `/doctor/safety` was sent to `/emergency`.
- A patient opening `/doctor/safety` and `/emergency/lookup` was sent to `/patient/overview`.
- Registration rejected a short password and the existing patient email. `qa.tester@pakhealth.demo` with code `000000` was rejected. Code `123456` created the account and signed it in.
- Forgot password rejected an unknown email. The patient reset flow rejected a bad code and mismatched passwords, then saved `NewDemo@123`. The old password failed and the new one signed in.

### Patient medical history

Passed:

- Empty save showed "Date, diagnosis, doctor, facility and description are required."
- A pending general record, QA home blood pressure, was added, edited in place, and still present after refresh as a single record.
- General and specific layers, pending and type filters, the 2024 date range, and an unmatched search behaved as expected on the patient chart.
- QA home blood pressure edited and Seasonal rhinitis flare were still pending after other documents were verified.
- The patient switch granted and then revoked doctor access without a reload. The patient chart still showed Maintenance hemodialysis started while doctors could not.

### Doctor permissions

Passed with Ayesha's specific access off:

- Doctor records did not list Maintenance hemodialysis and showed the restricted notice.
- The expanded routine review used the redaction sentence instead of dialysis wording.
- Safety did not list the kidney-risk alert, including a search for kidney.
- Patient search for diabetes matched nobody. Hypertension still matched Ayesha. Fatima stayed General only, without thalassemia or family-history text.
- The brief said specific history was hidden and did not include kidney disease, dialysis, Type 2 diabetes, or ischemic heart disease.
- Doctor notifications showed the interaction, HbA1c, and allergy items, not the kidney-risk title.

Passed after granting access, still without a reload:

- Maintenance hemodialysis started returned on the doctor chart.
- Safety showed "Kidney risk: medicine on the renal-risk list."
- Diabetes and dialysis search returned Ayesha as General + specific.
- The brief included those specific conditions and the kidney alert.

Revoking access hid those items again on the next client navigation.

### Scanner

Passed:

- `ibuprofen-clinic.png` extracted Ibuprofen and Knee pain, with an image preview and the simulated-confidence text.
- `clinic-photo.jpg` extracted Amoxicillin.
- `aspirin-note.jpeg` extracted Aspirin, with an image preview.
- `cbc-report.pdf` extracted the dummy CBC and opened a PDF iframe.
- A `.txt` file and a JPEG of 2,000,001 bytes were rejected with "Use a JPG, JPEG, PNG, or PDF file under 2 MB."
- Dosage was edited to 81 mg, then Verify & Sign filed one verified timeline row signed by Dr. Sana Malik. A second click was disabled and did not add a row.
- The other uploads stayed pending.

### Clinical safety

All four scripted scenarios were run. The page and toasts call them demonstrations, not clinical advice.

Passed:

- Penicillin plus amoxicillin: critical alert "Allergy conflict: penicillin-group medicine." The critical filter isolated it. Mark reviewed moved it to reviewed history.
- Kidney risk: the alert was stored, hidden while specific access was off, shown when access was granted, and hidden again when access was revoked. The Run Kidney risk button remains, because it is the scenario control rather than chart data.
- HbA1c deterioration: moderate alert, visible with general history, and the later Roman Urdu line used 8.4 to 9.1.
- Warfarin and aspirin: high alert naming Hassan Raza. Verifying the aspirin scan later created a second open alert of the same title. Those were two actions, and the timeline did not get a duplicate aspirin record.

### Emergency access

Passed as the paramedic:

- `123` and `11111-2222222-3` stayed on the lookup page with "No demonstration record matches this CNIC."
- `35202-1234567-1` showed Ayesha Khan, O+, Penicillin, ischemic heart disease, the hemodialysis schedule, and Imran Khan. Metformin, HbA1c, and other chart text were not on the card. The page says the card is a demonstration and not a full record.
- Payload `pakhealth-demo:42101-7654321-9` showed Hassan Raza, B+, atrial fibrillation, and dialysis "None recorded." Warfarin, aspirin, and oncology text were absent.
- Simulate QR scan opened Ayesha's card.
- The paramedic notification list showed access notices and the welcome note, not the clinical alert titles.
- Export PDF was absent while that setting was off.

There is no separate unavailable-patient flag. Unknown CNIC is the miss path.

### Doctor brief and Roman Urdu

Passed:

- Generate and Regenerate ran. The stored variant moved from 1 to 2 and the three-bullet summary changed on the page.
- With specific access off, the brief stayed on general history.
- These categories rendered with the "predefined template, not a translation model" label: HbA1c, penicillin, metformin, hypertension, dialysis, kidney, warning, follow-up, medicine, lab, diagnosis, and cardiac.

Copy summary was clicked. The toast was "The browser blocked copying. Select the summary and copy it manually." The clipboard itself was not checked, so this is not recorded as a successful copy.

### Application state

Passed:

- Reloads kept a remembered doctor session, a remembered paramedic session, and an unremembered patient session in the same tab.
- Access, role, and the PDF/audio settings updated open screens without a manual storage reset.
- PDF and audio controls appeared when enabled and disappeared when disabled.
- Restore original dummy data signed the user out, removed the registered account, removed the password override, removed the QA record, restored Ayesha/Hassan/Fatima access defaults, and restored Ayesha HbA1c to 6.9, 7.2, and 8.4. `Demo@123` worked again.
- At a 390px width, patient overview and history did not overflow horizontally, and the navigation toggle was present.

## Code review notes

Context updates for access, verification, and settings were reflected on the next screen without a stale specific brief. Record lists use record ids as keys. The scanner does not call `createObjectURL`. Forms that were exercised showed inline `role="alert"` errors for empty history, bad login, bad OTP, and unknown CNIC. Icon controls checked on the history page had accessible names, as did search, theme, profile, and notifications.

This was not a full accessibility audit or a screenshot pass of every route at two sizes.

## Remaining limitations

- Sign-in, OTP `123456`, charts, extraction, safety rules, briefs, and Roman Urdu are simulations in the browser.
- Hidden specific history is filtered in the doctor UI and is still present in browser storage.
- Every registered demo patient receives the same placeholder CNIC, `99999-0000000-1`.
- Copy depends on browser clipboard permission. This session's browser refused it, and the fallback message was shown.
- Build-time flags other than the runtime PDF and audio toggles were not turned off. Emergency demo stayed enabled.
- Vite still warns that the iconify chunk and the MSW browser chunk are larger than 500 kB.

## Security limitations

- Demo passwords and the OTP are constants shipped in the frontend.
- The session and the full chart live in `localStorage` or `sessionStorage`.
- Role switching is a demo control, not a server authorization check.
- Emergency lookup has no credential check beyond opening the paramedic demo.
- Nothing is sent to NADRA, a hospital, OCR, or an AI model. The app is not clinical software.

## Final commands

| Command | Result |
| --- | --- |
| `npm run lint` | Exit 0, after the fixes above |
| `npm run build` | Exit 0 (`tsc` and Vite 8.1.5). Chunk-size warnings only |
| Automated tests | Not run. No test script is defined |

Machine-readable results are in `docs/PAKHEALTH_FRONTEND_QA_RESULTS.json`.
