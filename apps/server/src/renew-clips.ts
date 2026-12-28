import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { SqliteSpeechClipRepository } from "@sona/data/sqlite/speech-clip-repository";
import { normalizeSpeechText, timeWords, type SpokenRange } from "@sona/domain/content/speech-words";
import type { SpeechSpeed } from "@sona/domain/settings/study-preferences";
import { SpeechClipService } from "@sona/services/content/speech-clip-service";
import { SpeechPace } from "@sona/services/limits/speech-pace";
import { AzureSpeechProvider, type AzureSpeechOptions } from "@sona/services/providers/azure-speech";
import { SpeechError, type SpeechFailure } from "@sona/services/providers/speech-error";

/** The other 5 of the 20 in a minute are for the learner. */
const REQUESTS_PER_MINUTE = 15;
/** After these, the next sentence would fail too. */
const STOP: SpeechFailure[] = ["no-key", "refused", "used-up"];
const STOP_AFTER_FAILURES = 5;
/** Slow first: it is what Sona plays at the start. */
const SPEEDS: SpeechSpeed[] = ["slow", "normal"];

export interface RenewClipsOptions {
  dataDirectory: string;
  getKey: () => string | null;
  region?: string | undefined;
  /** Never gets a sentence or a key. */
  say: (message: string) => void;
  /** Only for tests. */
  speech?: Pick<AzureSpeechOptions, "fetch" | "speak">;
  pace?: Pick<SpeechPace, "take" | "tryTake">;
}

/** The numbers of clips. A sentence has two: slow and normal. */
export interface RenewClipsResult {
  total: number;
  /** Were there before this run. */
  before: number;
  made: number;
  failed: number;
  withoutTime: number;
}

/**
 * Makes the clips of the new voice for each sentence that has a clip, and makes one again that had fewer than three tries. Sona can
 * keep running. The old clips stay. Can stop at any moment: the next run goes on from there.
 */
export async function renewClips(options: RenewClipsOptions): Promise<RenewClipsResult> {
  const { dataDirectory, say } = options;
  const database = createSqliteConnection({ databasePath: path.join(dataDirectory, "sona.db") });

  try {
    runShellMigrations(database, { web: true });
    const repository = new SqliteSpeechClipRepository(database);
    const clips = new SpeechClipService({
      repository,
      audioDirectory: path.join(dataDirectory, "audio"),
      provider: new AzureSpeechProvider({
        getKey: options.getKey,
        region: options.region,
        pace:
          options.pace ??
          new SpeechPace({
            takeRequest: (...input) => repository.takeRequest(...input),
            max: REQUESTS_PER_MINUTE,
            maxWaitMs: Infinity,
          }),
        ...options.speech,
      }),
    });

    const lessons = new SqliteContentLibraryRepository(database);
    const saved = repository.listSentences().map((one) => ({ ...one, text: normalizeSpeechText(one.text) }));
    const sentences = new Map(saved.map(({ text, blockId }) => [text, blockId]));
    const hadClip = new Set(saved.filter((one) => one.hadClip).map(({ text }) => text));
    const hasAllTimes = (text: string, words: SpokenRange[]) => {
      const blockId = sentences.get(text);
      const tokens = blockId ? lessons.getReadingBlock(blockId)!.tokens : [];
      return timeWords(text, tokens, words).missing === 0;
    };
    const old = [...sentences.keys()].filter((text) => hadClip.has(text) || clips.hasClip(text));
    const all = SPEEDS.flatMap((speed) => old.map((text) => ({ text, speed })));
    const todo = all.filter(({ text, speed }) => !clips.findBest(text, speed));
    const result = { total: all.length, before: all.length - todo.length, made: 0, failed: 0, withoutTime: 0 };
    say(`${old.length} sentences have a clip. Slow and normal, that is ${all.length} clips of the new voice. ${result.before} are there already.`);

    let failures = 0;
    for (const [index, { text, speed }] of todo.entries()) {
      try {
        await clips.ensureBest(text, speed);
        result.made += 1;
        failures = 0;
      } catch (error) {
        if (!(error instanceof SpeechError)) {
          throw error;
        }
        failures += 1;
        say(`Number ${index + 1} of ${todo.length}: ${error.message}`);
        if (STOP.includes(error.reason) || failures === STOP_AFTER_FAILURES) {
          say("Stopped here, because the others would fail too.");
          break;
        }
      }
      if ((index + 1) % 15 === 0) {
        say(`${index + 1} of ${todo.length}`);
      }
    }

    const ready = all.map(({ text, speed }) => ({ text, clip: clips.findBest(text, speed) }));
    result.failed = ready.filter(({ clip }) => !clip).length;
    result.withoutTime = ready.filter(({ text, clip }) => clip && !hasAllTimes(text, clip.words)).length;
    say(`Ready: ${result.made} new clips. ${all.length - result.failed} of ${all.length} are there.`);
    if (result.withoutTime > 0) {
      say(`${result.withoutTime} of them have a word without a time.`);
    }
    if (result.failed > 0) {
      say(`${result.failed} are missing. The old clips play for now. Run this again to go on.`);
    }
    return result;
  } finally {
    database.close();
  }
}
