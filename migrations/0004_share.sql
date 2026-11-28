-- The picture shown when a client's link is shared, drawn by the page editor. It has
-- a table of its own, so that adding it leaves the pictures already stored untouched.
CREATE TABLE share_images (
  code TEXT NOT NULL REFERENCES clients (code),
  kind TEXT NOT NULL CHECK (kind = 'share'),
  type TEXT NOT NULL CHECK (type = 'image/jpeg'),
  data BLOB NOT NULL CHECK (length(data) <= 500000),
  version TEXT NOT NULL,
  PRIMARY KEY (code, kind)
);
