import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { createServices } from "../../packages/services/src/create-services.js";
import { CLAUDE_KEY, claudeAnswer, pretendClaude } from "./claude.js";

/** All words are invented examples. */
export const WORDS = {
  우산: "umbrella",
  늦었어요: "was late",
  빌려주세요: "please lend me",
  창문: "window",
  조용해요: "is quiet",
  젖었어요: "got wet",
} as const;

const SENTENCES: Array<[string, Array<[string, string]>]> = [
  ["비가 와서 옷이 젖었어요.", [["젖었어요", "젖었어요"]]],
  ["저는 우산이 없어요.", [["우산", "우산이"]]],
  ["친구가 우산을 빌려줘요.", [["우산", "우산을"], ["빌려주세요", "빌려줘요"]]],
  ["그래도 옷이 다 젖었어요.", [["젖었어요", "젖었어요"]]],
  ["버스가 안 와서 학교에 늦었어요.", [["늦었어요", "늦었어요"]]],
  ["교실은 아주 조용해요.", [["조용해요", "조용해요"]]],
  ["선생님이 창문을 닫아요.", [["창문", "창문을"]]],
  ["젖은 신발 때문에 친구도 늦었어요.", [["젖었어요", "젖은"], ["늦었어요", "늦었어요"]]],
  ["창문 옆 자리가 조용해서 좋아요.", [["창문", "창문"], ["조용해요", "조용해서"]]],
  ["내일은 제가 우산을 빌려줄 거예요.", [["우산", "우산을"], ["빌려주세요", "빌려줄"]]],
];

export type Request = { system: string; messages: Array<{ content: string }> };

/** The card words as Claude got them. */
export const askedWords = (request: Request) =>
  [...request.messages[0]!.content.matchAll(/^- (\S+)(?: \(|$)/gm)].map(([, word]) => word!);

/** What Claude writes for these card words. Without some of them, their sentences have no word. */
export const lessonAnswer = (words: string[], without: string[] = [], count = 10) => ({
  sentences: SENTENCES.slice(0, count).map(([korean, links]) => ({
    korean,
    words: links
      .filter(([word]) => words.includes(word) && !without.includes(word))
      .map(([word, inSentence]) => ({ cardWord: word, inSentence })),
  })),
});

export const checkAnswer = (change: Record<string, unknown> = {}, wrong: number[] = []) => ({
  validationOutcome: "accepted",
  validatedDifficulty: 1,
  explanation: "",
  words: Array.from({ length: 20 }, (_, index) => ({ number: index + 1, isSameWord: !wrong.includes(index + 1) })),
  ...change,
});

/** A database in memory with one lesson, and the real services with a pretend Claude. */
export function createStudy(answers: Array<() => Response | Promise<Response>> = [() => claudeAnswer({})]) {
  const database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database, { web: true });
  database
    .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('l1', 'Lesson', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1)")
    .run();
  database
    .prepare(
      `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, tokens_json, difficulty, source_type, created_at)
       VALUES ('b1', 'l1', 1, '문장', '[{"surface":"문장"}]', 1, 'article', 1)`,
    )
    .run();
  const claude = pretendClaude(...answers);
  const services = createServices({
    database,
    audioDirectory: path.join(tmpdir(), "sona-card-lesson-audio"),
    getTextKey: () => CLAUDE_KEY,
    claude: { fetch: claude.fetch },
  });

  /** Saves a word and rates it at this time. */
  const review = (word: string, rating: string | null, reviewedAt = 1, meaning: string | null = null) => {
    const { reviewCardId } = services.readingSessionService.addToDeck({
      blockId: "b1",
      token: word,
      canonicalForm: word,
      sentenceContext: "문장",
      meaning: meaning ?? WORDS[word as keyof typeof WORDS] ?? null,
    });
    if (rating) {
      rate(reviewCardId!, rating, reviewedAt);
    }
    return reviewCardId!;
  };
  let events = 0;
  const rate = (cardId: string, rating: string, reviewedAt: number) => {
    database
      .prepare(
        `INSERT INTO review_events (id, review_card_id, rating, fsrs_grade, reviewed_at, previous_state, next_state,
           previous_due_at, next_due_at, scheduled_days)
         VALUES (?, ?, ?, 1, ?, 'New', 'Learning', 1, 2, 0)`,
      )
      .run(`e${(events += 1)}`, cardId, rating, reviewedAt);
    database.prepare("UPDATE review_cards SET reps = reps + 1, last_review_at = ? WHERE id = ?").run(reviewedAt, cardId);
  };
  const endRound = (startedAt: number, endedAt: number) =>
    database
      .prepare("INSERT INTO study_sessions VALUES (?, ?, ?, '2026-12-26', 5, 1, 'review-session')")
      .run(`r${endedAt}`, startedAt, endedAt);

  return { ...services, claude, database, endRound, rate, review };
}

export type Study = ReturnType<typeof createStudy>;

/** Six cards, in the order in which the lesson asks for them. */
export const reviewSix = (study: Study) =>
  (Object.keys(WORDS) as string[]).map((word, index) => study.review(word, "hard", 100 - index));

/** Waits until the lesson is made, or not. */
export async function madeLesson(study: Study) {
  await study.cardLessonService.whenDone();
  return study.cardLessonService.getState();
}
