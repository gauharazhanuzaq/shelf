CREATE TABLE shelf_demo (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  expires_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  data TEXT
);
--> statement-breakpoint
CREATE TABLE shelf_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  credential_version TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE shelf_rate (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
