-- Hair & Scalp: follow-ups between visits. Adds two tables; changes no
-- existing data.
--
-- follow_ups    one row for each call to a patient and each answer from a doctor
--   promised      the patient will carry on (doses, photos, calling back)
--   visit         a visit was booked during the call
--   no_answer     call again at next_at
--   ask_doctor    the doctor has to answer
--   no_change     doctor: the treatment stays as it is
--   book_visit    doctor: staff should book a visit
--   doctor_called doctor: spoke to the patient
CREATE TABLE follow_ups (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  at         timestamptz NOT NULL,
  by_id      integer REFERENCES users (id) ON DELETE SET NULL,
  by_name    text NOT NULL,
  result     text NOT NULL CHECK (result IN ('promised', 'visit', 'no_answer', 'ask_doctor', 'no_change', 'book_visit', 'doctor_called')),
  cause      text CHECK (cause IN ('forgot', 'travel', 'side_effect', 'no_change_seen', 'cost', 'other')),
  note       text NOT NULL DEFAULT '',
  -- The patient stays off the list until then, unless something new happens.
  next_at    timestamptz
);
CREATE INDEX follow_ups_patient_idx ON follow_ups (patient_id, at);

-- The patient's weekly answer in the app: how hair fall and scalp feel.
CREATE TABLE hair_checks (
  id         integer PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  at         timestamptz NOT NULL,
  feeling    text NOT NULL CHECK (feeling IN ('better', 'same', 'worse')),
  note       text NOT NULL DEFAULT ''
);
CREATE INDEX hair_checks_patient_idx ON hair_checks (patient_id, at);
