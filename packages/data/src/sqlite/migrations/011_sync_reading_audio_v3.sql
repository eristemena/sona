-- One clip for one text in one voice, for all lessons and cards that have this text.
-- The clips from before stay in block_audio_assets, so the version before still works.
CREATE TABLE speech_clips (
  text_hash TEXT NOT NULL,
  provider TEXT NOT NULL,
  voice TEXT NOT NULL,
  audio_file TEXT NOT NULL,
  words_json TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (text_hash, provider, voice)
);

-- The times of the last requests to the voice service, for all programs together.
CREATE TABLE speech_requests (
  requested_at INTEGER NOT NULL
);
