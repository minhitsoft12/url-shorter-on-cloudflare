-- D1 Database schema for URL shortener
DROP TABLE IF EXISTS links;

CREATE TABLE links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  original_url TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expiry TEXT,
  count INTEGER DEFAULT 0
);

-- Create index for faster slug lookups
CREATE INDEX idx_slug ON links(slug);

-- Create index for expiry lookups (for cleanup jobs)
CREATE INDEX idx_expiry ON links(expiry);
