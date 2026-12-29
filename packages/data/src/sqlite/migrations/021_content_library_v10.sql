-- The last round of "Build from meaning" in each language. No old table changes, so the version before opens the data.
CREATE TABLE exercise_rounds (
  language TEXT PRIMARY KEY NOT NULL CHECK (language IN ('en', 'id')),
  -- A page names its round, so an old page cannot change a newer one.
  id TEXT NOT NULL UNIQUE,
  -- The ids of its prepared lines in their order, as JSON. One that is gone is left out when it is read.
  line_ids TEXT NOT NULL,
  -- How many lines are behind the learner. All of them: the round is over.
  place INTEGER NOT NULL,
  -- What was checked at this place, as JSON, or null.
  checked TEXT,
  started_at INTEGER NOT NULL
);
