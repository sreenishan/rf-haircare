-- Hair & Scalp: first-visit appointments for new patients.
-- Adds one table; changes no existing data.
--
--   booked     waiting for the visit
--   arrived    checked in at the front desk
--   enrolled   became a hair patient (patient_id)
--   cancelled  cancelled before the visit
--   no_show    did not come
CREATE TABLE appointments (
  id           integer PRIMARY KEY,
  name         text NOT NULL,
  phone        text NOT NULL,
  age          integer CHECK (age BETWEEN 0 AND 120),
  sex          text CHECK (sex IN ('M', 'F', 'O')),
  city         text NOT NULL DEFAULT '',
  concern      text NOT NULL DEFAULT '',
  doctor_id    integer REFERENCES users (id),
  scheduled_at timestamptz NOT NULL,
  duration_min integer NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 10 AND 180),
  status       text NOT NULL CHECK (status IN ('booked', 'arrived', 'enrolled', 'cancelled', 'no_show')),
  patient_id   integer REFERENCES patients (id) ON DELETE SET NULL,
  notes        text NOT NULL DEFAULT '',
  booked_by    text NOT NULL,
  booked_at    timestamptz NOT NULL,
  arrived_at   timestamptz,
  closed_note  text
);
CREATE INDEX appointments_when_idx ON appointments (scheduled_at);
CREATE INDEX appointments_phone_idx ON appointments (phone);
