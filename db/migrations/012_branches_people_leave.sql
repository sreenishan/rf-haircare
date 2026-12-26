-- Hair & Scalp: more than one clinic, permissions for each person, doctor
-- profiles and doctors' leave. Adds only; no existing data is changed or lost.

-- One row per clinic (branch). `code` starts the patient numbers made there
-- (RFH/2026/00012) and never changes. The clinic that exists today becomes the
-- first one, with its name, address and phone from the clinic settings.
CREATE TABLE clinics (
  id         integer PRIMARY KEY,
  name       text NOT NULL,
  code       text NOT NULL UNIQUE,
  address    text NOT NULL DEFAULT '',
  phone      text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO clinics (id, name, code, address, phone)
SELECT 1, coalesce(nullif(v.value->>'clinicName', ''), 'Hair & Scalp Clinic'), 'RFH', coalesce(v.value->>'clinicAddress', ''), coalesce(v.value->>'clinicPhone', '')
FROM (SELECT 1) one LEFT JOIN app_config v ON v.key = 'settings';
INSERT INTO app_counter (name, value) VALUES ('clinics', 1) ON CONFLICT (name) DO NOTHING;

-- Everything recorded so far belongs to that first clinic.
ALTER TABLE patients       ADD COLUMN clinic_id integer NOT NULL DEFAULT 1 REFERENCES clinics (id);
ALTER TABLE appointments   ADD COLUMN clinic_id integer NOT NULL DEFAULT 1 REFERENCES clinics (id);
ALTER TABLE skin_referrals ADD COLUMN clinic_id integer NOT NULL DEFAULT 1 REFERENCES clinics (id);
ALTER TABLE clinic_queue   ADD COLUMN clinic_id integer NOT NULL DEFAULT 1 REFERENCES clinics (id);
CREATE INDEX patients_clinic_idx ON patients (clinic_id);
CREATE INDEX appointments_clinic_idx ON appointments (clinic_id);

-- clinic_ids: the clinics a doctor or staff member works at, e.g. [1, 3].
--             Owners see every clinic, whatever is written here.
-- permissions: only what differs from the role's usual rights, e.g.
--             {"billing": true, "photos": false}
-- weekly_off: days a doctor is not in, per clinic (0 = Sunday), e.g. {"1": [0]}
ALTER TABLE users ADD COLUMN clinic_ids jsonb;
ALTER TABLE users ADD COLUMN permissions jsonb;
ALTER TABLE users ADD COLUMN weekly_off jsonb;
UPDATE users SET clinic_ids = '[1]' WHERE role IN ('doctor', 'staff');

-- The doctor's profile, printed on prescriptions.
ALTER TABLE users ADD COLUMN qualifications text;
ALTER TABLE users ADD COLUMN registration_no text;
ALTER TABLE users ADD COLUMN speciality text;
ALTER TABLE users ADD COLUMN experience_years integer;
ALTER TABLE users ADD COLUMN signature_file text;

-- Days a doctor is away ('leave') or comes in on a usual day off ('extra').
--   from_min, to_min  minutes after midnight for part of a day; both empty = whole days
--   clinic_id         only for 'extra': where they come in
CREATE TABLE doctor_leave (
  id         integer PRIMARY KEY,
  doctor_id  integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('leave', 'extra')),
  from_date  date NOT NULL,
  to_date    date NOT NULL,
  from_min   integer,
  to_min     integer,
  clinic_id  integer REFERENCES clinics (id) ON DELETE CASCADE,
  note       text NOT NULL DEFAULT '',
  added_by   text NOT NULL,
  added_at   timestamptz NOT NULL,
  CHECK (to_date >= from_date),
  CHECK ((from_min IS NULL) = (to_min IS NULL)),
  CHECK (from_min IS NULL OR (from_min >= 0 AND to_min <= 1440 AND to_min > from_min AND from_date = to_date))
);
CREATE INDEX doctor_leave_dates_idx ON doctor_leave (doctor_id, to_date);
