-- Web data: keep only the file name of each clip, not the full path on one machine.
UPDATE block_audio_assets
SET audio_file_path = replace(
  audio_file_path,
  rtrim(audio_file_path, replace(audio_file_path, '/', '')),
  ''
)
WHERE audio_file_path LIKE '%/%';
