-- 1: the learner says that this lesson is a song. It keeps its kind. No old value changes.
ALTER TABLE content_library_items ADD COLUMN is_song INTEGER NOT NULL DEFAULT 0 CHECK (is_song IN (0, 1));
