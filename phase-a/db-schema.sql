-- Target schema for a fresh database. agents columns match api.js plus six
-- new columns (domain, triggers, tools, forbidden, requires, provider).
-- models/providers tables are owned by api.js and are not redefined here.
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  model TEXT,
  expertise TEXT,
  persona TEXT NOT NULL,
  enabled INTEGER DEFAULT 1,
  priority INTEGER DEFAULT 99,
  domain TEXT,
  triggers TEXT NOT NULL DEFAULT '[]',
  tools TEXT NOT NULL DEFAULT '[]',
  forbidden TEXT NOT NULL DEFAULT '[]',
  requires TEXT NOT NULL DEFAULT '[]',
  provider TEXT,
  updated_at INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ethics_rules (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'shared',
  updated_at INTEGER DEFAULT 0
);

-- models table: columns as of api.js 1221 plus migrations 1317-1328.
-- supports_* NULL means unknown, and unknown means DENY (Phase B).
CREATE TABLE IF NOT EXISTS models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  name TEXT NOT NULL,
  api_model TEXT NOT NULL,
  provider_name TEXT,
  type TEXT,
  priority INTEGER DEFAULT 99,
  enabled INTEGER DEFAULT 1,
  pinned INTEGER DEFAULT 0,
  supports_tools INTEGER DEFAULT NULL,
  supports_media INTEGER DEFAULT NULL,
  supports_stream INTEGER DEFAULT NULL,
  updated_at INTEGER DEFAULT 0,
  UNIQUE(provider, name)
);
