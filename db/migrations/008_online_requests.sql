-- Hair & Scalp: a first visit booked in the patient app waits for the clinic
-- to accept it ("requested"). Allows that status and adds two empty columns;
-- changes no existing data.
ALTER TABLE appointments DROP CONSTRAINT appointments_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('requested', 'booked', 'arrived', 'enrolled', 'cancelled', 'no_show'));
-- The accepted time a patient asked to move away from, until the clinic answers.
ALTER TABLE appointments ADD COLUMN moved_from timestamptz;
-- When the patient cancelled in the app, until someone at the clinic marks it as seen.
ALTER TABLE appointments ADD COLUMN cancel_alert_at timestamptz;
