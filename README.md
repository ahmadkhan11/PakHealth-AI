# PakHealth AI

Your Health. Your History. Your Future.

PakHealth AI is a patient health-record dashboard. The React app can run in demo mode with browser mock data, or in backend mode against the imported FastAPI service.

This is not clinical software. Backend mode still depends on Supabase, and the Gemini workflow is limited to synthetic demonstration documents.

See `docs/LOCAL_SETUP_GUIDE.md` for running the frontend and backend together.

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

Backend setup, API mapping, and remaining gaps are documented in `docs/BACKEND_INTEGRATION_REPORT.md`.
