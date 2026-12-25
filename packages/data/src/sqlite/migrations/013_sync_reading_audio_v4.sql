-- A lesson is finished when its last sentence was played or chosen.
ALTER TABLE reading_progress
ADD COLUMN is_finished INTEGER NOT NULL DEFAULT 0 CHECK (is_finished IN (0, 1));

UPDATE reading_progress
SET is_finished = 1
WHERE active_block_id = (
  SELECT id FROM content_blocks
  WHERE content_item_id = reading_progress.content_item_id
  ORDER BY sentence_ordinal DESC
  LIMIT 1
);

-- Triggers, so that the version before also keeps it right. The first sentence changes nothing: a look inside a
-- finished lesson does not make it unfinished.
CREATE TRIGGER finished_after_first_place AFTER INSERT ON reading_progress
WHEN NEW.active_block_id IS NOT NULL
BEGIN
  UPDATE reading_progress
  SET is_finished = NEW.active_block_id = (
    SELECT id FROM content_blocks
    WHERE content_item_id = NEW.content_item_id
    ORDER BY sentence_ordinal DESC
    LIMIT 1
  )
  WHERE content_item_id = NEW.content_item_id;
END;

CREATE TRIGGER finished_after_place AFTER UPDATE OF updated_at ON reading_progress
WHEN NEW.active_block_id IS NOT NULL
BEGIN
  UPDATE reading_progress
  SET is_finished = CASE NEW.active_block_id
    WHEN (
      SELECT id FROM content_blocks
      WHERE content_item_id = NEW.content_item_id
      ORDER BY sentence_ordinal DESC
      LIMIT 1
    ) THEN 1
    WHEN (
      SELECT id FROM content_blocks
      WHERE content_item_id = NEW.content_item_id
      ORDER BY sentence_ordinal
      LIMIT 1
    ) THEN is_finished
    ELSE 0
  END
  WHERE content_item_id = NEW.content_item_id;
END;

-- The place goes to the next sentence, or to the last one that is left. `updated_at` stays, so this alone does not
-- make the lesson finished.
CREATE TRIGGER place_of_deleted_sentence BEFORE DELETE ON content_blocks
BEGIN
  UPDATE reading_progress
  SET
    active_block_id = COALESCE(
      (
        SELECT id FROM content_blocks
        WHERE content_item_id = OLD.content_item_id AND sentence_ordinal > OLD.sentence_ordinal
        ORDER BY sentence_ordinal
        LIMIT 1
      ),
      (
        SELECT id FROM content_blocks
        WHERE content_item_id = OLD.content_item_id AND sentence_ordinal < OLD.sentence_ordinal
        ORDER BY sentence_ordinal DESC
        LIMIT 1
      )
    ),
    playback_state = 'idle',
    current_time_ms = 0,
    highlighted_token_index = NULL
  WHERE active_block_id = OLD.id;
END;
