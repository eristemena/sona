-- The last round of "Listen and build". No old table changes, so the version before opens the data.
CREATE TABLE listen_rounds (
  -- Always 1: there is one round, for all languages of the meanings.
  number INTEGER PRIMARY KEY NOT NULL CHECK (number = 1),
  -- A page names its round, so an old page cannot change a newer one.
  id TEXT NOT NULL,
  -- Its lines in their order, as JSON: the id and the Korean of each one. The Korean shows if a line was changed.
  lines TEXT NOT NULL,
  -- How many lines are behind the learner. All of them: the round is over.
  place INTEGER NOT NULL,
  -- 1: the learner saw the line at this place.
  is_shown INTEGER NOT NULL CHECK (is_shown IN (0, 1)),
  started_at INTEGER NOT NULL
);
