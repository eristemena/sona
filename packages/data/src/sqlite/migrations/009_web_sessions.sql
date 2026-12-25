-- Web data: logged-in devices. Only a hash of each login, so the file cannot be used to log in.
CREATE TABLE web_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  password_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL
);
