-- The websites of clients, each opened at /e/<code>. Rows are paused rather than
-- deleted, so that a code, which may be printed as a QR code, is never given out again.
CREATE TABLE clients (
  code TEXT PRIMARY KEY
    CHECK (length(code) BETWEEN 2 AND 40)
    CHECK (code NOT GLOB '*[^a-z0-9-]*')
    CHECK (code NOT GLOB '-*' AND code NOT GLOB '*-')
    CHECK (code NOT IN ('admin', 'api', 'demo', 'e', 'sde')),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  website_url TEXT NOT NULL CHECK (website_url GLOB 'https://*'),
  view TEXT NOT NULL DEFAULT 'desktop' CHECK (view IN ('desktop', 'mobile')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
