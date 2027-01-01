-- What the last rating of each card changed, so that it can be taken back. The version before does not write it.
CREATE TABLE last_ratings (
  review_card_id TEXT PRIMARY KEY NOT NULL REFERENCES review_cards(id) ON DELETE CASCADE,
  -- No reference: after Undo the rating is gone, and the row stays for the same request again.
  review_event_id TEXT NOT NULL,
  -- The end of the round that was saved with it.
  study_session_id TEXT,
  -- The card before the rating.
  fsrs_state TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  elapsed_days INTEGER NOT NULL,
  scheduled_days INTEGER NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  last_review_at INTEGER,
  is_undone INTEGER NOT NULL DEFAULT 0 CHECK (is_undone IN (0, 1))
);

-- How many ratings a study day had. A deleted card takes nothing away. Empty for the days before this: they always stay.
ALTER TABLE study_days ADD COLUMN ratings INTEGER;

DROP TRIGGER study_day_of_rating;
CREATE TRIGGER study_day_of_rating AFTER INSERT ON review_events
BEGIN
  INSERT INTO study_days (study_date, ratings)
  VALUES (date(NEW.reviewed_at / 1000, 'unixepoch', 'localtime'), 1)
  ON CONFLICT (study_date) DO UPDATE SET ratings = ratings + 1;
END;
