-- How a client's pages look. `design` holds the changed settings as JSON; an empty one
-- is the usual look. Pictures are small, resized before they are sent.
ALTER TABLE clients ADD COLUMN design TEXT NOT NULL DEFAULT '{}';

CREATE TABLE client_images (
  code TEXT NOT NULL REFERENCES clients (code),
  kind TEXT NOT NULL CHECK (kind IN ('logo', 'picture')),
  type TEXT NOT NULL CHECK (type IN ('image/png', 'image/jpeg', 'image/webp')),
  data BLOB NOT NULL CHECK (length(data) <= 500000),
  version TEXT NOT NULL,
  PRIMARY KEY (code, kind)
);
