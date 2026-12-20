# PakHealth AI — First administrator bootstrap

Date: 2026-12-20  
Automatic admin creation: **not performed**  
Public admin-registration endpoint: **does not exist and must not be added**

Public `POST /api/patients/register` always creates `profiles.role = patient`.  
`POST /api/auth/staff` can create a doctor or paramedic, and only when the caller is already an admin.  
The first administrator therefore has to be created out of band in a controlled Supabase process.

Do this only on a **non-production** project, after migrations are applied and after explicit approval.

## Why this is required

Staff registration checks `actor.role == "admin"`. With an empty `profiles` table, nobody can call that endpoint successfully. Creating a public `/register-admin` route would be an unrestricted privilege grant and is out of scope.

## Safe procedure

### 1. Confirm the project

In the Supabase dashboard, confirm the project name and URL are the non-production project intended for this demo. Stop if there is any doubt.

### 2. Create the Auth user

1. Open **Authentication → Users**
2. Choose **Add user → Create new user**
3. Use a synthetic mailbox you control, for example `admin.demo@example.com`
4. Set a unique password and store it outside the repository
5. Enable **Auto Confirm User**
6. Create the user
7. Copy the user UUID

Do not put this password in `.env.development`, `.env.production`, or any `VITE_` variable.

### 3. Insert the admin profile

Open the SQL editor and run the following, replacing the UUID and name. Do not change the role to anything other than `admin`.

```sql
INSERT INTO public.profiles (id, full_name, role, is_demo)
VALUES (
  '00000000-0000-4000-8000-000000000001', -- replace with the Auth user UUID
  'Synthetic Demo Admin',
  'admin',
  FALSE
);
```

`profiles.id` must equal `auth.users.id`. The foreign key will reject a random UUID.

If `is_demo` is not yet present, migration 003 has not been applied. Apply migrations first.

### 4. Verify the profile role

```sql
SELECT id, full_name, role, is_demo
FROM public.profiles
WHERE id = '00000000-0000-4000-8000-000000000001';
```

Expected result: one row, `role = admin`, `is_demo = false`.

Then verify through the API after the backend is running:

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/auth/login -ContentType 'application/json' -Body (@{
  email = 'admin.demo@example.com'
  password = '<admin-password>'
} | ConvertTo-Json)

$login.user.role
```

Expected: `admin`.

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/api/auth/me -Headers @{
  Authorization = "Bearer $($login.access_token)"
}
```

Expected: `user.role` is `admin`.

Do not paste tokens into tickets, screenshots, or committed files.

### 5. Create doctor and paramedic accounts through the admin API

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/auth/staff -ContentType 'application/json' -Headers @{
  Authorization = "Bearer $($login.access_token)"
} -Body (@{
  full_name = 'Synthetic Demo Doctor'
  email = 'doctor.demo@example.com'
  password = '<doctor-password>'
  role = 'doctor'
} | ConvertTo-Json)
```

Repeat with `role = 'paramedic'` for the paramedic account.

A patient or doctor token must receive 403 from `/api/auth/staff`.

### 6. Optional SQL verification of staff roles

```sql
SELECT id, full_name, role, is_demo
FROM public.profiles
WHERE role IN ('admin', 'doctor', 'paramedic')
ORDER BY role, full_name;
```

## What not to do

- Do not add a public admin registration endpoint
- Do not set `role = admin` from the React app
- Do not put the service-role key in the frontend
- Do not bootstrap the first admin on a production project
- Do not reuse a real staff mailbox
- Do not leave the first admin password in shell history files that get committed

## If the profile insert is skipped

Login can succeed in Supabase Auth and still fail in PakHealth with `Application profile not found`. Create the `profiles` row with `role = admin` and retry `/api/auth/me`.

## Security verdict

This procedure is secure for a first non-production bootstrap because:

- it requires dashboard or SQL access to the non-production project
- it does not add a public admin endpoint
- it verifies the resulting profile role in SQL and through `/api/auth/me`
- later staff accounts go through the existing admin-only API

It is a manual, approval-gated process. This review did not create an administrator.
