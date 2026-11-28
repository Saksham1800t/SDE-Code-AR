-- Signing in to the admin panel. A sign-in is stored as a fingerprint, never as what
-- the browser holds. Sign-in tries are kept for a short while, to slow guessing.
-- Times are in seconds.
CREATE TABLE admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

CREATE TABLE sign_in_tries (
  address TEXT NOT NULL,
  tried_at INTEGER NOT NULL
);
