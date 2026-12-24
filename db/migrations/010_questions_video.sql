-- Hair & Scalp: questions with photos, and video calls. Adds three tables and
-- two columns with a default; changes no existing data.

-- What a patient asks between visits, with up to four photos, and the answer.
CREATE TABLE patient_questions (
  id             integer PRIMARY KEY,
  patient_id     integer NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
  topic          text NOT NULL CHECK (topic IN ('hair_fall', 'scalp', 'medicine', 'progress', 'other')),
  body           text NOT NULL,
  -- Stored file names. Shown only through /api/questions after a role check.
  photos         jsonb NOT NULL DEFAULT '[]',
  asked_at       timestamptz NOT NULL,
  answer         text,
  -- What the doctor asks the patient to do next.
  next_step      text CHECK (next_step IN ('video', 'visit')),
  answered_by    text,
  answered_by_id integer REFERENCES users (id) ON DELETE SET NULL,
  answered_at    timestamptz,
  -- When the patient opened the answer.
  seen_at        timestamptz
);
CREATE INDEX patient_questions_patient_idx ON patient_questions (patient_id, asked_at);

-- A visit can be a video call. "video" is a call asked for by someone who is
-- already a patient; "first" is a first visit, at the clinic or on video.
ALTER TABLE appointments ADD COLUMN mode text NOT NULL DEFAULT 'in_clinic' CHECK (mode IN ('in_clinic', 'online'));
ALTER TABLE appointments ADD COLUMN purpose text NOT NULL DEFAULT 'first' CHECK (purpose IN ('first', 'video'));

-- How the two browsers of a call find each other. No picture or sound passes
-- through or is stored here; rows are deleted after a day.
--   room  'r12' = review 12, 'v5' = appointment 5
CREATE TABLE call_signals (
  id         bigserial PRIMARY KEY,
  room       text NOT NULL,
  side       text NOT NULL CHECK (side IN ('doctor', 'patient')),
  peer       text NOT NULL,
  to_peer    text,
  kind       text NOT NULL,
  payload    jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX call_signals_room_idx ON call_signals (room, id);

-- Who is in the call right now.
CREATE TABLE call_presence (
  room    text NOT NULL,
  side    text NOT NULL CHECK (side IN ('doctor', 'patient')),
  peer    text NOT NULL,
  seen_at timestamptz NOT NULL,
  PRIMARY KEY (room, side)
);
