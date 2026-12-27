-- How a line is built, as Claude wrote it. One row for each line and language. No old table changes.
CREATE TABLE line_breakdowns (
  block_id TEXT NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'id')),
  -- What it was made from. When one of them is another one now, the breakdown does not count.
  korean TEXT NOT NULL,
  meaning TEXT NOT NULL,
  -- 0: there is nothing to break down in this line.
  is_good INTEGER NOT NULL CHECK (is_good IN (0, 1)),
  -- For exercises, later. No screen shows it.
  is_for_exercise INTEGER NOT NULL CHECK (is_for_exercise IN (0, 1)),
  -- The words, the rows, the steps and the note, as JSON. Null when the line is not good.
  content TEXT,
  -- The number of the form of the content.
  form INTEGER NOT NULL,
  model_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (block_id, language)
);
