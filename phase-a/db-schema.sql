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
