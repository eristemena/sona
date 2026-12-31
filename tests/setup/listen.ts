import { vi } from "vitest";

import type { SpeechSpeed } from "../../packages/domain/src/settings/study-preferences.js";
import { pretendSpeak } from "./speech.js";
import { createTestServer, type TestServerOptions } from "./web-server.js";

/** Invented lines with 3 to 5 words. */
export const LINES = [
  "우산이 문 옆에 있어요.",
  "고양이가 창문에서 자요.",
  "저는 아침마다 차를 마셔요.",
  "내일 우리 같이 산에 가요!",
  "동생이 빨간 모자를 샀어요.",
  "버스가 아주 늦게 왔어요.",
  "오늘 저녁은 국수예요.",
  "그 책은 정말 재미있어요.",
  "바람이 많이 불어요.",
  "의자가 두 개 있어요.",
  "강아지가 물을 마셔요.",
  "형은 부엌에서 노래해요.",
];

/** The real server with a pretend voice, and lines that this voice already said. */
export async function createListenServer(options: TestServerOptions = {}) {
  const speak = vi.fn(pretendSpeak);
  const server = await createTestServer(undefined, undefined, {
    ...options,
    services: { getVoiceKey: () => "test", speech: { speak }, ...options.services },
  });
  let lessons = 0;
  let seenAt = 1;

  /** Saves a lesson and gives the ids of its lines. */
  function lesson(lines: string[]) {
    const id = `lesson:${(lessons += 1)}`;
    server.database
      .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, 'x', 'x', ?, 'x', 'x', 1)")
      .run(id, `Lesson ${lessons}`, id);
    const insert = server.database.prepare(
      `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
       VALUES (?, ?, ?, ?, 1, 'article', 1)`,
    );
    return lines.map((korean, index) => {
      const blockId = `${id}-${index + 1}`;
      insert.run(blockId, id, index + 1, korean);
      return blockId;
    });
  }

  const hear = (blockId: string) =>
    server.services.readingSessionService.flushExposureLog({
      entries: [{ blockId, token: "x", seenAt: (seenAt += 1) }],
    });
  const say = (blockId: string, speed: SpeechSpeed = "slow") =>
    server.services.audioCacheService.ensureBlockAudio(blockId, speed);

  /** Lines that can be used. */
  async function heardLesson(lines: string[], speed: SpeechSpeed = "slow") {
    const ids = lesson(lines);
    for (const id of ids) {
      await say(id, speed);
      hear(id);
    }
    speak.mockClear();
    // As if it was more than a minute ago.
    server.database.prepare("DELETE FROM speech_requests").run();
    return ids;
  }

  const result = async (method: string, input: unknown) => (await server.post(method, input)).json().result;

  return {
    ...server,
    speak,
    lesson,
    hear,
    say,
    heardLesson,
    /** The next round, after the learner finished the one that is open. */
    async round(without: string[] = []) {
      const id = server.database.prepare("SELECT id FROM listen_rounds").pluck().get();
      if (id) {
        await server.post("listen/goTo", { round: id, line: null, isShown: false });
      }
      return result("listen/getRound", { without });
    },
    clip: (blockId: string, korean: string, speed: SpeechSpeed = "slow") =>
      result("listen/ensureClip", { blockId, korean, speed }),
    /** Every row of every table, without the logins. */
    tables: () => {
      const names = server.database
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name <> 'web_sessions' ORDER BY name")
        .pluck()
        .all() as string[];
      return Object.fromEntries(names.map((name) => [name, server.database.prepare(`SELECT * FROM "${name}"`).all()]));
    },
  };
}
