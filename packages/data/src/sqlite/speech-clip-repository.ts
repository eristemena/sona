import type Database from 'better-sqlite3'

import type { WordTiming } from '@sona/domain/content'
import type { SpokenRange } from '@sona/domain/content/speech-words'

export interface SpeechClipKey {
  textHash: string
  provider: string
  voice: string
}

export interface SpeechClipRecord extends SpeechClipKey {
  audioFile: string
  words: SpokenRange[]
  durationMs: number
  createdAt: number
}

/** A clip of the voice from before. */
export interface OldClip {
  audioFile: string
  modelId: string
  voice: string
  durationMs: number | null
  /** Empty when the times are of the same sentence in another lesson. */
  timings: WordTiming[]
}

export class SqliteSpeechClipRepository {
  constructor(private readonly database: Database.Database) {}

  find({ textHash, provider, voice }: SpeechClipKey): SpeechClipRecord | null {
    const row = this.database
      .prepare('SELECT * FROM speech_clips WHERE text_hash = ? AND provider = ? AND voice = ?')
      .get(textHash, provider, voice) as
      | { audio_file: string; words_json: string; duration_ms: number; created_at: number }
      | undefined

    return row
      ? {
          textHash,
          provider,
          voice,
          audioFile: row.audio_file,
          words: JSON.parse(row.words_json) as SpokenRange[],
          durationMs: row.duration_ms,
          createdAt: row.created_at,
        }
      : null
  }

  save(clip: SpeechClipRecord): void {
    this.database
      .prepare(
        `INSERT OR REPLACE INTO speech_clips
           (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at)
         VALUES (@textHash, @provider, @voice, @audioFile, @words, @durationMs, @createdAt)`,
      )
      .run({ ...clip, words: JSON.stringify(clip.words) })
  }

  /** Clips from before with one of these hashes. Those of this block come first. */
  findOldClips(textHashes: string[], blockId: string | null): OldClip[] {
    const rows = this.database
      .prepare(
        `SELECT block_id = @blockId AS own, audio_file_path, model_id, voice, duration_ms, timings_json
         FROM block_audio_assets
         WHERE generation_state = 'ready' AND audio_file_path IS NOT NULL
           AND text_hash IN (SELECT value FROM json_each(@hashes))
         ORDER BY own DESC, last_accessed_at DESC`,
      )
      .all({ blockId, hashes: JSON.stringify(textHashes) }) as Array<{
      own: number | null
      audio_file_path: string
      model_id: string
      voice: string
      duration_ms: number | null
      timings_json: string | null
    }>

    return rows.map((row) => ({
      audioFile: row.audio_file_path,
      modelId: row.model_id,
      voice: row.voice,
      durationMs: row.duration_ms,
      timings: row.own && row.timings_json ? (JSON.parse(row.timings_json) as WordTiming[]) : [],
    }))
  }

  /** The voices that made the clips from before. */
  listOldVoices(): Array<{ modelId: string; voice: string }> {
    return this.database
      .prepare('SELECT DISTINCT model_id AS modelId, voice FROM block_audio_assets')
      .all() as Array<{ modelId: string; voice: string }>
  }

  /**
   * All that can be played: the sentences of the cards, and then those of the lessons.
   * `hadClip` is also true when the sentence was changed after its old clip was made.
   */
  listSentences(): Array<{ text: string; blockId: string | null; hadClip: 0 | 1 }> {
    return this.database
      .prepare(
        `SELECT sentence_context AS text, NULL AS blockId, 0 AS hadClip FROM review_cards WHERE sentence_context IS NOT NULL
         UNION ALL
         SELECT korean, id, id IN (SELECT block_id FROM block_audio_assets WHERE generation_state = 'ready')
         FROM content_blocks`,
      )
      .all() as Array<{ text: string; blockId: string | null; hadClip: 0 | 1 }>
  }

  /**
   * Takes a place for one request. Gives 0, or how long to wait when there were `max`
   * requests in the time window. Safe with more than one program.
   */
  takeRequest(now: number, max: number, windowMs: number): number {
    return this.database
      .transaction(() => {
        // Also removes times in the future, after a wrong clock.
        this.database
          .prepare('DELETE FROM speech_requests WHERE requested_at <= ? OR requested_at > ?')
          .run(now - windowMs, now)
        const oldest = this.database
          .prepare('SELECT requested_at FROM speech_requests ORDER BY requested_at DESC LIMIT 1 OFFSET ?')
          .pluck()
          .get(max - 1) as number | undefined

        if (oldest !== undefined) {
          return oldest + windowMs - now
        }
        this.database.prepare('INSERT INTO speech_requests (requested_at) VALUES (?)').run(now)
        return 0
      })
      .immediate()
  }
}
