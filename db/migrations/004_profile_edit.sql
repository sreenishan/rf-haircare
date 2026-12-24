-- Allow users to edit their own name and username.
-- username_changes tracks how many times the username has been changed (capped at 2).
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_changes integer NOT NULL DEFAULT 0;
