-- A study day has at least one saved rating. It stays when the card and its ratings are deleted.
CREATE TABLE study_days (
  study_date TEXT PRIMARY KEY NOT NULL
);

INSERT INTO study_days (study_date)
SELECT study_date FROM study_sessions WHERE cards_reviewed > 0
UNION
SELECT date(reviewed_at / 1000, 'unixepoch', 'localtime') FROM review_events;

-- Triggers, so that the version before also saves the day.
CREATE TRIGGER study_day_of_rating AFTER INSERT ON review_events
BEGIN
  INSERT INTO study_days (study_date)
  VALUES (date(NEW.reviewed_at / 1000, 'unixepoch', 'localtime'))
  ON CONFLICT DO NOTHING;
END;

CREATE TRIGGER study_day_of_session AFTER INSERT ON study_sessions
WHEN NEW.cards_reviewed > 0
BEGIN
  INSERT INTO study_days (study_date) VALUES (NEW.study_date)
  ON CONFLICT DO NOTHING;
END;
