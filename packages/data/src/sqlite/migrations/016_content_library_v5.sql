-- The Indonesian of cards, lines and words. The old tables hold only English, so the version before finds all it knows.
CREATE TABLE card_indonesian (
  review_card_id TEXT PRIMARY KEY NOT NULL REFERENCES review_cards(id) ON DELETE CASCADE,
  meaning TEXT,
  grammar_pattern TEXT,
  grammar_details TEXT,
  sentence_translation TEXT,
  written_by TEXT NOT NULL CHECK (written_by IN ('claude', 'owner')),
  -- Null for a text of the owner.
  model_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- The same as line_english.
CREATE TABLE line_indonesian (
  block_id TEXT PRIMARY KEY NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  -- The text that this Indonesian was made from. After an edit it is another one, and then the Indonesian does not count.
  korean TEXT NOT NULL,
  indonesian TEXT NOT NULL,
  model_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- The same as annotations. Its english_gloss is the meaning here.
CREATE TABLE annotations_indonesian (
  id TEXT PRIMARY KEY NOT NULL,
  canonical_form TEXT NOT NULL,
  sentence_context_hash TEXT NOT NULL,
  surface TEXT NOT NULL,
  part_of_speech TEXT NOT NULL,
  meaning TEXT NOT NULL,
  romanization TEXT NOT NULL,
  grammar_note TEXT NOT NULL,
  grammar_explanation TEXT,
  model_id TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  refreshed_at INTEGER NOT NULL,
  stale_after INTEGER NOT NULL,
  last_served_at INTEGER NOT NULL,
  refresh_state TEXT NOT NULL CHECK (refresh_state IN ('fresh', 'stale', 'refreshing')),
  UNIQUE (canonical_form, sentence_context_hash)
);
