-- The card words that a lesson was made from, also the ones that no sentence has.
CREATE TABLE lesson_card_words (
  content_item_id TEXT NOT NULL REFERENCES content_library_items(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  card_word TEXT NOT NULL,
  -- Empty when the card is deleted.
  review_card_id TEXT REFERENCES review_cards(id) ON DELETE SET NULL,
  PRIMARY KEY (content_item_id, position)
);

CREATE INDEX idx_lesson_card_words_card ON lesson_card_words(review_card_id);

-- The same word in a sentence, with its ending. It is the word and not its place, so an edit needs no change here.
CREATE TABLE lesson_card_marks (
  block_id TEXT NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  content_item_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (block_id, word),
  FOREIGN KEY (content_item_id, position)
    REFERENCES lesson_card_words(content_item_id, position) ON DELETE CASCADE
);

CREATE INDEX idx_lesson_card_marks_word ON lesson_card_marks(content_item_id, position);
