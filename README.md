# RF Health · Hair & Scalp

The Hair & Scalp module for RF Health by RAPDFLY: clinic software and a patient app that follow each hair patient from the first visit to visible results. Built from `rf-health-hair-scalp-plan.md`.

This is a **standalone application** with its own PostgreSQL database. It does not touch the RF Health HMS codebase (`Desktop/rf-health`) or its Supabase database. It uses the same stack and conventions (Next.js 15 App Router, React 19, Tailwind v4, Inter, lucide icons, server actions, `authorize()` in every action).

## Requirements

- Node.js 20 or later
- PostgreSQL 15 or later (this PC: PostgreSQL 17, Windows service `postgresql-x64-17`, port 5432)

## Configuration (`.env`)

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | The local database: `postgresql://user:password@host:5432/hair_scalp` |
| `SUPABASE_DB_URL` | When set, the app uses RF Health's Supabase project instead of `DATABASE_URL`. Paste the **Session pooler** URI from Supabase → Connect (port 5432; not the transaction pooler on 6543). Every Hair & Scalp table lives in its own `hair_scalp` schema, so RF Health's tables in `public` are never read or changed; the app refuses to run in `public` on Supabase. The connection is always encrypted. |
| `DB_SCHEMA` | Optional. Schema for the Hair & Scalp tables (default `hair_scalp` on Supabase, `public` locally). |
| `DATABASE_SSL_CA` | Optional. Path to the Supabase CA certificate (Project Settings → Database → SSL) so the server certificate is verified, not only encrypted. |
| `APP_SECRET` | Random string of 32+ characters. Signs sign-in codes. Changing it cancels pending SMS codes. |
| `SMS_PROVIDER` | Empty: patients sign in only with the clinic QR code. `msg91`: SMS sign-in codes (also set `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID`, a DLT-approved OTP template). `console`: codes are printed in the server log; for testing only. |
| `EMAIL_PROVIDER` | Empty: email is off (no Email OTP sign-in or password reset by email; registrations are not email-verified). `smtp`: send through any SMTP server; also set `SMTP_HOST`, `SMTP_PORT` (587, or 465 with TLS), `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM`. For Gmail run `npm run email:setup`: it asks for the address and a Google app password, sends a test email and fills these in. `console`: emails are printed in the server log; for testing only. |
| `APP_URL` | Public address. When it starts with `https://`, session cookies are marked Secure. `SECURE_COOKIES=1` or `0` overrides. |
| `UPLOAD_DIR` | Optional. Where photos are stored (default `./data/uploads`). |

`.env` and `.env.postgres-admin` (the PostgreSQL superuser password for this PC) are private and excluded from git.

## Run it

```bash
npm install
npm run db:check     # read-only: which database, can it connect, what's there
npm run db:migrate   # creates or updates the tables (adds only, never drops)
npm run build
npm start            # http://localhost:3100 (runs db:migrate first)
# during development
npm run dev
```

## First run

1. Open the app and click **Sign up**. The **first** account created becomes the **clinic owner** (users, settings, billing). Do this right after installing: on a server others can reach, whoever signs up first owns the clinic.
2. As the owner, set the clinic name, address and phone under **Clinic Settings**. **Add a clinic** there if you have more than one; each has its own patients, team and clinic code.
3. Doctors and staff sign up themselves with the **clinic code** shown under **Users**, or the owner adds them under **Users** with a temporary password (they must choose their own at first sign-in).
4. Under **Users**, open a person to choose where they work and **What they can do**. Doctors fill their profile and signature under **My account** and mark days away under **Doctors' Leave**.
5. A doctor fills **Clinical Templates** (diagnoses, scalp findings, lab panels, regimens, session packages, products, what-to-expect notes). The case sheet, package sale and the app's shop use these lists.

## Sign-in and security

- **Clinic team:** username or email, and password. Passwords are scrypt-hashed, at least 10 characters with letters and numbers. Five wrong attempts lock the account for 15 minutes; the owner can reset the password, which also unlocks the account and signs that user out everywhere. Sessions last 12 hours, or 7 days with **Remember me**.
- **Email OTP and Forgot password** (when email is set up): a 6-digit code to the email on the account (10-minute expiry, 5 attempts, one code a minute, five an hour). The form gives the same answer whether or not the email has an account. Resetting the password signs the user out everywhere else.
- **Sign up** (`/register`, like ppmsai.com): name, mobile, email, doctor or clinic staff, and a password. The first account becomes the owner and works at once. **Everyone after that needs the clinic code**, which the owner sees under Users and gives to the team; with it they are signed in at once, without it no account is made. A new code can be made at any time and stops the old one. The username is made from the email (both work for sign-in). With email set up, the address is confirmed with a code first ("Verify email & continue"), and owners with an email are told about each person who joined.
- **Patient sign-up** (`/register?mode=patient`): works only when an SMS provider is set. A 6-digit code (10-minute expiry, 5 attempts, one a minute, five an hour) must prove the mobile number before any record is opened or created. An existing record is linked only when the number, first name and sex match one record without an account.
- **Patients:** staff show the activation QR code on the patient's record; the patient scans it and confirms the last four digits of their mobile number. A code works once, for 15 minutes and 5 tries. **Show new QR code** on the record lets a returning patient back in and signs them out on other phones. Later sign-ins use a 6-digit SMS code (5-minute expiry, 5 attempts, one code a minute, five an hour) when an SMS provider is set, or a new QR code from the clinic. Family members sharing one number choose who is signing in. Sessions last 30 days.
- Session cookies are http-only; the database stores only a SHA-256 hash of each session id and an HMAC of each SMS code.
- Deactivating a user or completing an erasure ends their sessions immediately.
- Every action checks the role on the server (see the table below). Every change is written to the activity log.

## What each role can do

| Action | Doctor | Staff | Owner | Patient |
| --- | --- | --- | --- | --- |
| Book first-visit appointments, check in, cancel | ✓ | ✓ | ✓ | |
| Enrol patients (from a booking or a walk-in), record intake, take clinic photos, manage consents | ✓ | ✓ | | |
| Case sheet, grading, plan and labs, release progress, close reviews | ✓ | | | |
| Sell packages, log sessions | ✓ | ✓ | | |
| Record payments, handle product orders | | ✓ | ✓ | |
| Export progress report (consent-checked, logged) | ✓ | | ✓ | |
| Clinical templates | ✓ | | | |
| Users, erasure, breach reports, export log, settings | | | ✓ | |
| Doses, home photos, questionnaire, progress, reviews, orders, privacy | | | | ✓ (own record only) |

## Vercel (production)

Live at **https://rf-hair-scalp.vercel.app** (Vercel project `rf-hair-scalp`, team `d302`, region Mumbai `bom1`). The folder is linked to the project (`.vercel/`).

- **Database:** the limited Supabase user `hair_scalp_app` through the transaction pooler (port 6543). It can read and write only the `hair_scalp` schema, and its default `search_path` is `hair_scalp`. Its connection string is in the private file `.env.vercel`. Migrations are **not** run on Vercel: run `npm run db:migrate` on this PC (as the postgres user) before deploying a change that adds one.
- **Photos:** private Supabase Storage bucket `hair-scalp-photos` (JPEG only, 3 MB max). Set by `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `PHOTO_BUCKET`; without them the app uses `UPLOAD_DIR` on disk.
- **Environment Variables** (Vercel → Project → Settings): `SUPABASE_DB_URL`, `DB_SCHEMA`, `APP_SECRET`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PHOTO_BUCKET`. Email and SMS settings can be added the same way.
- **Deploy a change:** `npm run build` (to check), then `vercel deploy --prod`. `.vercelignore` keeps `.env*`, `data/` and `logs/` out of every upload.
- **Sign-up is open:** anyone who reaches the site can create an account and see patient records. Deactivate unknown accounts under Users.

## Running on this PC

The Windows scheduled task **RF Health Hair & Scalp - Server** runs `node scripts/serve.mjs` when you log in to Windows. It applies pending migrations, starts the app on port 3100 and restarts it within seconds if it stops. Logs: `logs/server-YYYY-MM-DD.log` (14 days kept).

- Stop or start it in Task Scheduler, or in PowerShell with `Stop-ScheduledTask` / `Start-ScheduledTask -TaskName "RF Health Hair & Scalp - Server"`. Stopping the task stops the app.
- To start before anyone logs in (after a power cut, for example), an administrator re-registers the task to run at startup under the SYSTEM account.
- After changing the code: `npm run build`, then restart the task.

## Backups

The scheduled task **RF Health Hair & Scalp - Daily backup** runs `scripts/backup.mjs` every day at 21:00 (or as soon as the PC is on, if it was off at 21:00). It writes to `BACKUP_DIR` (default `C:\HairScalpBackups`):

- `photos\`: a mirror of the photo folder (`UPLOAD_DIR`). Photos removed by an erasure request leave the backup too.
- `database\hair_scalp_YYYY-MM-DD.dump`: the Hair & Scalp schema (from Supabase or the local database), the last 14 days.
- `backup.log`: one line per run, including any failure.

`C:\HairScalpBackups` is on the same disk as the app: it protects against mistakes, not against the disk failing. Set `BACKUP_DIR` in `.env` to an external drive or a synced folder, then run the backup task once.

To restore: `pg_restore --no-owner --dbname=<connection> hair_scalp_YYYY-MM-DD.dump` into an empty `hair_scalp` schema, and copy `photos\` back into `UPLOAD_DIR`.

## Not yet connected

- **Skin module referrals:** the Skin Referrals screen fills when the RF Health Skin module is connected. Until then staff enrol patients directly.
- **Video for online reviews:** the review room shows the camera self-view and the review template; the call itself needs RF Health Online Consults.
- **Reminders:** browser notifications while the app is open; push notifications need the RF Health mobile app.

See `docs/SCHEMA.md` for the tables and how they map onto RF Health.
