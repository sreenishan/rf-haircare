-- Hair & Scalp: the live queue. Adds one table; changes no existing data.

-- When someone who is at the clinic arrived, was called in and left. Holds no
-- names: they come from the patient record or the appointment.
--   ref  'a12' = appointment 12, 'r4' = review 4, 's9' = session 9,
--        'w3'  = a patient who came without a booking (3 is this row's id)
CREATE TABLE clinic_queue (
  id         integer PRIMARY KEY,
  ref        text NOT NULL,
  patient_id integer REFERENCES patients (id) ON DELETE CASCADE,
  doctor_id  integer REFERENCES users (id) ON DELETE SET NULL,
  reason     text NOT NULL DEFAULT '',
  arrived_at timestamptz NOT NULL,
  called_at  timestamptz,
  done_at    timestamptz
);
CREATE INDEX clinic_queue_arrived_idx ON clinic_queue (arrived_at);
