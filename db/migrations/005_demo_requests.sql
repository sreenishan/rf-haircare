-- Hair & Scalp: demo requests sent from the public landing page.
-- Adds one table; changes no existing data.
CREATE TABLE demo_requests (
  id           bigserial PRIMARY KEY,
  name         text NOT NULL,
  clinic       text NOT NULL,
  mobile       text NOT NULL,
  email        text,
  city         text NOT NULL DEFAULT '',
  message      text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now(),
  contacted_at timestamptz,
  contacted_by integer REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX demo_requests_created_idx ON demo_requests (created_at DESC);
CREATE INDEX demo_requests_mobile_idx ON demo_requests (mobile, created_at);
