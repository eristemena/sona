import { tmpdir } from "node:os";
import path from "node:path";

import { vi } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { createServices, type CreateServicesOptions } from "../../packages/services/src/create-services.js";
import { CLAUDE_KEY, claudeAnswer } from "./claude.js";

export interface AskedLine {
  number: number;
  korean: string;
}
interface WrittenLine {
  number: number;
  firstWord: string;
  english: string;
}

export const englishOf = (korean: string) => `English of ${korean}`;
const firstWord = (korean: string) => korean.match(/[\p{L}\p{N}]+/u)?.[0] ?? "";

/** A good answer for these lines. */
export const writeAll = (lines: AskedLine[]): WrittenLine[] =>
  lines.map(({ korean, number }) => ({ number, firstWord: firstWord(korean), english: englishOf(korean) }));

/** What Claude answers for the lines of a request. */
type Answer = (lines: AskedLine[]) => WrittenLine[] | Response | Promise<WrittenLine[] | Response>;

/** Invented lines, each with another first word. */
export const linesOf = (count: number) => Array.from({ length: count }, (_, index) => `단어${index + 1}는 좋아요.`);

/** The real services with a pretend Claude, and a database in memory. */
export function createEnglish(options: Partial<CreateServicesOptions> = {}) {
  const database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database, { web: true });
  const requests: Array<{ body: any; lines: AskedLine[]; question: string }> = [];
  const claude = { answer: writeAll as Answer };
  const services = createServices({
    database,
    audioDirectory: path.join(tmpdir(), "sona-line-english-audio"),
    getTextKey: () => CLAUDE_KEY,
    claude: {
      fetch: vi.fn(async (_url: unknown, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        const question: string = body.messages[0].content;
        const lines = [...question.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, korean]) => ({
          number: Number(number),
          korean: korean!,
        }));
        requests.push({ body, lines, question });
        const stopped = new Promise<never>((_resolve, reject) =>
          init?.signal?.addEventListener("abort", () => reject(new DOMException("stopped", "AbortError"))),
        );
        const answer = await Promise.race([claude.answer(lines), stopped]);
        return answer instanceof Response ? answer : claudeAnswer({ lines: answer });
      }) as unknown as typeof fetch,
      ...options.claude,
    },
    ...(({ claude: _claude, ...rest }) => rest)(options),
  });

  let lessons = 0;
  /** Saves a lesson and gives the ids of its lines. */
  function lesson(lines: string[]): { id: string; blockIds: string[] } {
    const id = `l${(lessons += 1)}`;
    database
      .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, 'x', 'x', ?, 'x', 'x', 1)")
      .run(id, `Lesson ${id}`, id);
    const insert = database.prepare(
      `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
       VALUES (?, ?, ?, ?, 1, 'article', 1)`,
    );
    const blockIds = lines.map((_, index) => `${id}-${index + 1}`);
    lines.forEach((korean, index) => insert.run(blockIds[index], id, index + 1, korean));
    return { id, blockIds };
  }

  const ensure = (blockId: string) => services.lineTextService.ensure(blockId);

  return {
    ...services,
    database,
    requests,
    lesson,
    ensure,
    setAnswer: (answer: Answer) => void (claude.answer = answer),
    /** The lines that have a row, in their order. */
    saved: () =>
      database
        .prepare(
          `SELECT line_english.korean, english FROM line_english
           JOIN content_blocks ON content_blocks.id = block_id ORDER BY content_item_id, sentence_ordinal`,
        )
        .all() as Array<{ korean: string; english: string }>,
    /** The English that Reading gets for each line. */
    shown: (contentItemId: string) =>
      services.readingSessionService.getReadingSession(contentItemId).blocks.map(({ translation }) => translation ?? null),
  };
}

export type English = ReturnType<typeof createEnglish>;
