-- 1: a new paragraph or verse starts at this line. No old value changes, so the version before opens the data.
ALTER TABLE content_blocks ADD COLUMN starts_paragraph INTEGER NOT NULL DEFAULT 0 CHECK (starts_paragraph IN (0, 1));
