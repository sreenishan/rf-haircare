-- Hair & Scalp: patient sign-ups waiting for the SMS code that proves the
-- mobile number is theirs. No patient record is opened or created before
-- that. Adds one table; changes no existing data.
CREATE TABLE patient_signups (
  id            bigserial PRIMARY KEY,
  name          text NOT NULL,
  mobile        text NOT NULL,
  email         text NOT NULL,
  age           integer NOT NULL CHECK (age BETWEEN 1 AND 110),
  sex           text NOT NULL CHECK (sex IN ('M', 'F', 'O')),
  pattern       text NOT NULL CHECK (pattern IN ('male', 'female', 'patchy')),
  city          text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  code_hash     text NOT NULL,
  attempts      integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL
);
CREATE INDEX patient_signups_mobile_idx ON patient_signups (mobile, created_at);
