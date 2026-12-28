-- The kind and the basic form of the word on a card. No old table changes, so the version before opens the data.
CREATE TABLE card_word_types (
  review_card_id TEXT PRIMARY KEY NOT NULL REFERENCES review_cards(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  basic_form TEXT NOT NULL,
  -- The meaning of the basic form. Null when it is not known in this language.
  meaning_en TEXT,
  meaning_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
