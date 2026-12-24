-- Hair & Scalp: app QR codes expire and stop after wrong tries, so staff can
-- safely show a returning patient a new one. Adds two columns; codes shown
-- before this have no time and count as expired.
ALTER TABLE patients ADD COLUMN app_code_at timestamptz;
ALTER TABLE patients ADD COLUMN app_code_tries integer NOT NULL DEFAULT 0;
