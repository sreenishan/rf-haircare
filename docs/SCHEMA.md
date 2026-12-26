# Hair & Scalp data model

The app keeps its records in PostgreSQL: the local database, or RF Health's Supabase project when `SUPABASE_DB_URL` is set. On Supabase every table below lives in the `hair_scalp` schema (each connection sets `search_path` to it), next to RF Health's own tables in `public`, which Hair & Scalp never reads or changes. The schema is in `db/migrations` and is applied by `npm run db:migrate`, which runs each file once in a transaction and records it in `schema_migrations`. Migrations only add; nothing drops data. No RF Health table, migration or API was created or changed.

## How the app reads and writes

`src/lib/store.ts` maps each table to a TypeScript type (`src/lib/types.ts`).

- **Reads:** `await db()` loads the clinic's records once per request.
- **Writes:** `tx()` opens a transaction and takes a clinic-wide advisory lock, so two writes never interleave. It then loads a fresh copy, applies the change, and writes back only the rows that were added, changed or removed. Statements for data outside the loaded copy run in the same transaction.
- **Ids:** assigned from `app_counter` inside that lock.
- **Partly loaded tables:** `dose_logs` loads the last 90 days plus each patient's first five weeks; `audit_log` loads the latest 300 entries. `clinic_queue` loads the last two days. Rows that weren't loaded are never deleted by a write. Erasure removes them with explicit SQL.

Clinic settings and templates are JSON documents in `app_config`.

## Tables

| Table | Purpose | In RF Health (when merged) |
| --- | --- | --- |
| `users` | Clinic users (doctor, staff, owner) and patient app logins; scrypt password hash, lockout counters, temporary-password flag, optional email (unique, lowercase) and mobile | RF Health auth (`app_user`); map doctor, front desk and admin roles |
| `clinics` | The clinics (branches): name, address, phone and the fixed short code that starts patient numbers | RF Health hospital / branch master |
| `doctor_leave` | Days or hours a doctor is away (`leave`), or comes in on a usual day off (`extra`) | RF Health doctor calendar |
| `auth_sessions` | Signed-in sessions, stored as SHA-256 of the cookie | RF Health `session` |
| `otp_codes` | Patient SMS sign-in codes, stored as HMAC, with expiry and attempt count | RF Health patient app sign-in |
| `access_requests` | Doctors and staff who registered on `/register`: unverified until the email code is typed, then approved. Older rows may be pending or rejected from when the owner approved each person. The password hash is cleared once the account is made | RF Health user onboarding |
| `email_codes` | Clinic email codes (sign-in, password reset, registration check), stored as HMAC | RF Health auth |
| `appointments` | First visits booked before someone is a hair patient: booked, checked in, enrolled (linked to `patients`), cancelled or no-show | RF Health appointments / OPD booking |
| `clinic_queue` | Live queue: when someone at the clinic arrived, was called in and left. No names; `ref` points to the appointment, review or session | RF Health OPD queue |
| `patients` | Hair service enrolment: UHID, pattern, treating doctor, status, app activation | New `hair_enrolment` keyed to `patient` |
| `skin_referrals` | Skin patients who answered yes to "Hair or scalp concerns?" | Query on the Skin intake |
| `intakes` | Hair questionnaire (clinic or app), answers as JSON | New `hair_intake` |
| `case_sheets` | Pull test, scalp findings, trichoscopy, diagnosis | New `hair_case_sheet` |
| `gradings` | Norwood, Ludwig, Sinclair, SALT (regions as JSON) | New `hair_grading` |
| `photos` | Standard views, clinic or home, quality and alignment results; the image file is in `UPLOAD_DIR` | New `hair_photo`, AI photo pipeline storage |
| `progress_releases` | Before/after pairs released to the patient app | New `hair_progress_release` |
| `plans`, `dose_logs` | Regimen with reminder times; adherence log (unique per dose) | Prescription engine plus `dose_log` |
| `packages`, `package_payments`, `treatment_sessions` | Packages, part payments and sessions | Appointments and billing |
| `reviews` | Reviews at the doctor's set weeks, missed and rebooked | Appointments; Online Consults for video |
| `consents` | Consent per purpose, revocable | Shared `consent` |
| `export_log`, `audit_log` | Every export, every change, and who opened which patient record | `audit_log` / `recordAudit()` |
| `erasure_requests`, `breach_reports` | DPDP erasure and CERT-In breach flows | Platform-wide tables |
| `product_orders` | Product reorders from the app | Pharmacy and billing |
| `app_config`, `app_counter`, `schema_migrations` | Settings and templates, id counters, applied migrations | Masters |

`patients`, `appointments`, `skin_referrals` and `clinic_queue` carry a `clinic_id`. `db()` and `tx()` in `src/lib/store.ts` show and save only the clinics a person works at (`users.clinic_ids`; owners see all). SQL that goes around them must filter by clinic itself (search, reports, activity log, calls).

`users` also holds: `permissions` (only what differs from the role's usual rights, see `src/lib/access.ts`), `weekly_off` (a doctor's usual days off per clinic, 0 = Sunday), and the doctor profile printed on prescriptions (`qualifications`, `registration_no`, `speciality`, `experience_years`, `signature_file`).

Foreign keys tie every clinical row to `patients` (`ON DELETE CASCADE`) and record authorship to `users`.

## AI features

| Feature | State |
| --- | --- |
| Photo quality check (light, contrast, sharpness, resolution) | Live, in the browser before saving (`src/lib/photo-analysis.ts`); the server refuses photos that did not pass |
| Photo alignment (shift, tilt, zoom to the view's baseline) | Live, normalised cross-correlation in the browser |
| Hair density / coverage score | Not built. Held pending CDSCO medical device software assessment |
| Grade suggestion | Not built. Held pending the same assessment |
