-- Hair & Scalp: initial schema.
-- Every table is new, hair-specific data. Ids are assigned by the app from
-- app_counter inside a serialised write transaction (see src/lib/store.ts).

CREATE TABLE app_counter (
  name  text PRIMARY KEY,
  value integer NOT NULL
);

-- Clinic settings and doctor-configured templates (one JSON document each).
CREATE TABLE app_config (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE patients (
  id               integer PRIMARY KEY,
  uhid             text NOT NULL UNIQUE,
  name             text NOT NULL,
  age              integer NOT NULL CHECK (age BETWEEN 0 AND 120),
  sex              text NOT NULL CHECK (sex IN ('M', 'F', 'O')),
  phone            text NOT NULL,
  city             text NOT NULL DEFAULT '',
  source           text NOT NULL CHECK (source IN ('skin_referral', 'walk_in', 'app')),
  doctor_id        integer NOT NULL,
  enrolled_at      timestamptz NOT NULL,
  status           text NOT NULL CHECK (status IN ('active', 'completed', 'discontinued', 'erased')),
  abha_number      text,
  app_activated_at timestamptz,
  app_code         text UNIQUE,
  pattern          text NOT NULL CHECK (pattern IN ('male', 'female', 'patchy'))
);
CREATE INDEX patients_phone_idx ON patients (phone);
CREATE INDEX patients_doctor_idx ON patients (doctor_id);

CREATE TABLE users (
  id                   integer PRIMARY KEY,
  username             text UNIQUE,
  name                 text NOT NULL,
  role                 text NOT NULL CHECK (role IN ('doctor', 'staff', 'owner', 'patient')),
  title                text NOT NULL DEFAULT '',
  patient_id           integer UNIQUE REFERENCES patients (id) ON DELETE CASCADE,
  active               boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  password_hash        text,
  must_change_password boolean NOT NULL DEFAULT false,
  failed_logins        integer NOT NULL DEFAULT 0,
  locked_until         timestamptz,
  last_login_at        timestamptz,
  CHECK ((role = 'patient') = (patient_id IS NOT NULL)),
  CHECK (role = 'patient' OR username IS NOT NULL)
);

ALTER TABLE patients ADD CONSTRAINT patients_doctor_fk FOREIGN KEY (doctor_id) REFERENCES users (id);

-- Signed-in sessions. Only a SHA-256 hash of the cookie value is stored.
CREATE TABLE auth_sessions (
  id_hash      text PRIMARY KEY,
  user_id      integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  user_agent   text
);
CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at);

-- Patient sign-in codes sent by SMS. Only an HMAC of the code is stored.
CREATE TABLE otp_codes (
  id          bigserial PRIMARY KEY,
  phone       text NOT NULL,
  code_hash   text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  consumed_at timestamptz
);
CREATE INDEX otp_codes_phone_idx ON otp_codes (phone, created_at DESC);

CREATE TABLE skin_referrals (
  id          integer PRIMARY KEY,
  uhid        text NOT NULL,
  name        text NOT NULL,
  age         integer NOT NULL,
  sex         text NOT NULL CHECK (sex IN ('M', 'F', 'O')),
  phone       text NOT NULL,
  city        text NOT NULL DEFAULT '',
  concern     text NOT NULL DEFAULT '',
  referred_at timestamptz NOT NULL,
  referred_by text NOT NULL DEFAULT '',
  status      text NOT NULL CHECK (status IN ('pending', 'enrolled', 'declined')),
  patient_id  integer REFERENCES patients (id) ON DELETE SET NULL
);

CREATE TABLE intakes (
  id           integer PRIMARY KEY,
  patient_id   integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  source       text NOT NULL CHECK (source IN ('app', 'clinic')),
  submitted_at timestamptz NOT NULL,
  answers      jsonb NOT NULL
);
CREATE INDEX intakes_patient_idx ON intakes (patient_id);

CREATE TABLE case_sheets (
  id              integer PRIMARY KEY,
  patient_id      integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id       integer NOT NULL REFERENCES users (id),
  visit_date      date NOT NULL,
  pull_test       text NOT NULL CHECK (pull_test IN ('negative', 'positive')),
  pull_test_hairs integer,
  scalp_findings  jsonb NOT NULL DEFAULT '[]',
  trichoscopy     text NOT NULL DEFAULT '',
  diagnosis       text NOT NULL,
  notes           text NOT NULL DEFAULT '',
  signed_at       timestamptz NOT NULL
);
CREATE INDEX case_sheets_patient_idx ON case_sheets (patient_id);

CREATE TABLE gradings (
  id           integer PRIMARY KEY,
  patient_id   integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id    integer NOT NULL REFERENCES users (id),
  date         date NOT NULL,
  scale        text NOT NULL CHECK (scale IN ('norwood', 'ludwig', 'sinclair', 'salt')),
  value        text NOT NULL,
  salt_regions jsonb
);
CREATE INDEX gradings_patient_idx ON gradings (patient_id);

CREATE TABLE photos (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  view       text NOT NULL,
  source     text NOT NULL CHECK (source IN ('clinic', 'home')),
  taken_at   timestamptz NOT NULL,
  taken_by   text NOT NULL,
  file       text NOT NULL,
  quality    jsonb NOT NULL,
  alignment  jsonb
);
CREATE INDEX photos_patient_idx ON photos (patient_id, view, taken_at);

CREATE TABLE plans (
  id           integer PRIMARY KEY,
  patient_id   integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id    integer NOT NULL REFERENCES users (id),
  created_at   timestamptz NOT NULL,
  regimen_name text NOT NULL,
  items        jsonb NOT NULL,
  labs         jsonb NOT NULL DEFAULT '[]',
  advice       text NOT NULL DEFAULT '',
  active       boolean NOT NULL
);
CREATE INDEX plans_patient_idx ON plans (patient_id);

CREATE TABLE dose_logs (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  plan_id    integer NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
  item_name  text NOT NULL,
  date       date NOT NULL,
  time       text NOT NULL,
  logged_at  timestamptz NOT NULL,
  UNIQUE (patient_id, plan_id, item_name, date, time)
);
CREATE INDEX dose_logs_patient_date_idx ON dose_logs (patient_id, date);

CREATE TABLE packages (
  id             integer PRIMARY KEY,
  patient_id     integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  name           text NOT NULL,
  session_type   text NOT NULL,
  total_sessions integer NOT NULL CHECK (total_sessions > 0),
  price          integer NOT NULL CHECK (price >= 0),
  created_at     timestamptz NOT NULL,
  created_by     text NOT NULL,
  status         text NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')),
  invoice_no     text NOT NULL UNIQUE
);
CREATE INDEX packages_patient_idx ON packages (patient_id);

CREATE TABLE package_payments (
  package_id  integer NOT NULL REFERENCES packages (id) ON DELETE CASCADE,
  id          integer NOT NULL,
  amount      integer NOT NULL CHECK (amount > 0),
  mode        text NOT NULL CHECK (mode IN ('Cash', 'UPI', 'Card')),
  paid_at     timestamptz NOT NULL,
  received_by text NOT NULL,
  PRIMARY KEY (package_id, id)
);

CREATE TABLE treatment_sessions (
  id             integer PRIMARY KEY,
  patient_id     integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  package_id     integer NOT NULL REFERENCES packages (id) ON DELETE CASCADE,
  number         integer NOT NULL,
  scheduled_at   timestamptz NOT NULL,
  status         text NOT NULL CHECK (status IN ('scheduled', 'done', 'missed', 'cancelled')),
  consent_signed boolean NOT NULL DEFAULT false,
  notes          text NOT NULL DEFAULT '',
  done_at        timestamptz,
  done_by        text
);
CREATE INDEX treatment_sessions_patient_idx ON treatment_sessions (patient_id);
CREATE INDEX treatment_sessions_scheduled_idx ON treatment_sessions (scheduled_at);

CREATE TABLE reviews (
  id          integer PRIMARY KEY,
  patient_id  integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  label       text NOT NULL,
  due_date    date NOT NULL,
  mode        text NOT NULL CHECK (mode IN ('in_clinic', 'online')),
  status      text NOT NULL CHECK (status IN ('scheduled', 'attended', 'missed')),
  slot        text,
  attended_at timestamptz,
  outcome     text,
  booked_by   text NOT NULL CHECK (booked_by IN ('clinic', 'patient')),
  rebooked_as integer
);
CREATE INDEX reviews_patient_idx ON reviews (patient_id);
CREATE INDEX reviews_due_idx ON reviews (due_date);

CREATE TABLE progress_releases (
  id              integer PRIMARY KEY,
  patient_id      integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  view            text NOT NULL,
  before_photo_id integer NOT NULL REFERENCES photos (id) ON DELETE CASCADE,
  after_photo_id  integer NOT NULL REFERENCES photos (id) ON DELETE CASCADE,
  note            text NOT NULL DEFAULT '',
  released_at     timestamptz NOT NULL,
  released_by     integer NOT NULL REFERENCES users (id)
);
CREATE INDEX progress_releases_patient_idx ON progress_releases (patient_id);

CREATE TABLE consents (
  id          integer PRIMARY KEY,
  patient_id  integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('clinical_record', 'teaching', 'research')),
  granted_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  recorded_by text NOT NULL,
  method      text NOT NULL CHECK (method IN ('in_clinic_signed', 'patient_app'))
);
CREATE INDEX consents_patient_idx ON consents (patient_id);

CREATE TABLE export_log (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id),
  what       text NOT NULL,
  purpose    text NOT NULL,
  by_name    text NOT NULL,
  logged_at  timestamptz NOT NULL
);
CREATE INDEX export_log_patient_idx ON export_log (patient_id);

CREATE TABLE erasure_requests (
  id           integer PRIMARY KEY,
  patient_id   integer NOT NULL REFERENCES patients (id),
  patient_name text NOT NULL,
  requested_at timestamptz NOT NULL,
  reason       text NOT NULL DEFAULT '',
  status       text NOT NULL CHECK (status IN ('pending', 'completed', 'rejected')),
  closed_at    timestamptz,
  closed_by    text,
  note         text
);

CREATE TABLE breach_reports (
  id                   integer PRIMARY KEY,
  title                text NOT NULL,
  detected_at          timestamptz NOT NULL,
  description          text NOT NULL DEFAULT '',
  affected_patients    integer NOT NULL DEFAULT 0,
  reported_by          text NOT NULL,
  cert_in_reported_at  timestamptz,
  board_notified_at    timestamptz,
  patients_notified_at timestamptz,
  status               text NOT NULL CHECK (status IN ('open', 'closed'))
);

CREATE TABLE product_orders (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  items      jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  status     text NOT NULL CHECK (status IN ('placed', 'ready', 'collected', 'cancelled')),
  paid_mode  text CHECK (paid_mode IN ('Cash', 'UPI', 'Card'))
);
CREATE INDEX product_orders_patient_idx ON product_orders (patient_id);

CREATE TABLE audit_log (
  id         integer PRIMARY KEY,
  logged_at  timestamptz NOT NULL,
  by_name    text NOT NULL,
  action     text NOT NULL,
  patient_id integer,
  detail     text NOT NULL DEFAULT ''
);
CREATE INDEX audit_log_patient_idx ON audit_log (patient_id);
CREATE INDEX audit_log_time_idx ON audit_log (logged_at DESC);
