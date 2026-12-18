# PakHealth AI

Your Health. Your History. Your Future.

PakHealth AI is a frontend demonstration of a patient health record. Doctors, patients, and paramedics use separate demo roles. Medical history, document scanning, safety alerts, doctor briefs, and emergency cards are simulated in the browser.

This is not clinical software. No hospital system, NADRA service, OCR engine, or AI model is connected.

## Demo sign-in

Password for every built-in account: `Demo@123`  
Verification code: `123456`  
Emergency dummy CNIC: `35202-1234567-1`

| Role | Email |
| --- | --- |
| Patient | `patient@pakhealth.demo` |
| Doctor | `doctor@pakhealth.demo` |
| Paramedic | `paramedic@pakhealth.demo` |

## Scripts

```bash
npm install
npm run dev
npm run lint
npm run build
```

`npm run dev` serves the app at `http://localhost:5173`. `npm run build` type-checks with `tsc` before the production bundle.
