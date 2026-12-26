-- The English of a line in a lesson. A line without it has no row.
CREATE TABLE line_english (
  block_id TEXT PRIMARY KEY NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  -- The text that this English was made from. After an edit it is another one, and then the English does not count.
  korean TEXT NOT NULL,
  english TEXT NOT NULL,
  model_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
