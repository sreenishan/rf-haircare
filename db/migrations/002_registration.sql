-- Hair & Scalp: self-registration with owner approval, email sign-in codes
-- and password reset by email. Adds only; changes no existing data.

-- Clinic users may have an email (for sign-in codes and password reset) and
-- a mobile number. Emails are stored lowercase.
ALTER TABLE users ADD COLUMN email text;
ALTER TABLE users ADD COLUMN mobile text;
CREATE UNIQUE INDEX users_email_idx ON users (email) WHERE email IS NOT NULL;

-- Doctors and staff who registered on /register. They cannot sign in until
-- the clinic owner approves; approval creates the row in `users`.
--   unverified  waiting for the email code (only when email is set up)
--   pending     waiting for the owner
--   approved    user created (user_id)
--   rejected    turned down by the owner
CREATE TABLE access_requests (
  id            bigserial PRIMARY KEY,
  name          text NOT NULL,
  mobile        text NOT NULL,
  email         text NOT NULL,
  role          text NOT NULL CHECK (role IN ('doctor', 'staff')),
  title         text NOT NULL DEFAULT '',
  username      text NOT NULL,
  password_hash text,
  status        text NOT NULL CHECK (status IN ('unverified', 'pending', 'approved', 'rejected')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  verified_at   timestamptz,
  reviewed_at   timestamptz,
  reviewed_by   integer REFERENCES users (id) ON DELETE SET NULL,
  user_id       integer REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX access_requests_status_idx ON access_requests (status, created_at DESC);
CREATE UNIQUE INDEX access_requests_open_email_idx ON access_requests (email) WHERE status IN ('unverified', 'pending');
CREATE UNIQUE INDEX access_requests_open_username_idx ON access_requests (username) WHERE status IN ('unverified', 'pending');

-- Codes sent by email: clinic sign-in, password reset, registration check.
-- Only an HMAC of the code is stored.
CREATE TABLE email_codes (
  id          bigserial PRIMARY KEY,
  email       text NOT NULL,
  purpose     text NOT NULL CHECK (purpose IN ('signin', 'reset', 'register')),
  code_hash   text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  consumed_at timestamptz
);
CREATE INDEX email_codes_email_idx ON email_codes (email, purpose, created_at DESC);
