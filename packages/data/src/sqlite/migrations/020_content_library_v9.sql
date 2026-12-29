-- What Claude prepared for "Build from meaning". No old table changes, so the version before opens the data.
CREATE TABLE line_exercises (
  -- The page knows a line only by this. A new answer has a new one.
  id TEXT PRIMARY KEY NOT NULL,
  block_id TEXT NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'id')),
  -- What it was made from. When one of them is another one now, the answer does not count.
  korean TEXT NOT NULL,
  meaning TEXT NOT NULL,
  -- As Claude wrote it, as JSON. The checks run each time that it is read.
  answer TEXT NOT NULL,
  -- The number of the form of the answer.
  form INTEGER NOT NULL,
  -- How many times Claude was asked for this Korean and this meaning.
  tries INTEGER NOT NULL,
  model_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (block_id, language)
);
CREATE INDEX line_exercises_by_text ON line_exercises (korean, meaning, language);
