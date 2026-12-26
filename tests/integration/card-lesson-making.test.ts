import { afterEach, describe, expect, it, vi } from "vitest";

import {
  askedWords,
  checkAnswer,
  createStudy,
  lessonAnswer,
  madeLesson,
  reviewSix,
  WORDS,
  type Request,
  type Study,
} from "../setup/card-lesson.js";
import { claudeAnswer, claudeFailure } from "../setup/claude.js";

let study: Study;
afterEach(() => {
  study.database.close();
  vi.restoreAllMocks();
});

const ALL = Object.keys(WORDS);
const write = (without: string[] = [], count = 10) => () => claudeAnswer(lessonAnswer(ALL, without, count));
const check = (change: Record<string, unknown> = {}, wrong: number[] = []) => () => claudeAnswer(checkAnswer(change, wrong));
const refused = check({ validationOutcome: "rejected", validatedDifficulty: null });

/** Six cards, and Claude gives these answers one after another. */
async function make(...answers: Array<() => Response>) {
  study = createStudy(answers);
  study.cardLessonService.start(reviewSix(study));
  const state = await madeLesson(study);
  return {
    state,
    asked: study.claude.requests.length,
    lesson: state.status === "ready" ? study.readingSessionService.getReadingSession(state.contentItemId) : null,
    lessons: study.contentRepository.listLibraryItems().length - 1,
  };
}

describe("what Claude gets for a lesson from cards", () => {
  it("gets the card words, their meanings, the level and single words, and no sentences or titles", async () => {
    study = createStudy([write(), check()]);
    const cardIds = reviewSix(study);
    study.knownWordService.markKnownWord({ canonicalForm: "학교", surface: "학교", source: "manual" });
    study.database.prepare("INSERT INTO exposure_log VALUES ('b1', '친구', 1), ('b1', '친구', 2), ('b1', '오늘', 1)").run();
    study.cardLessonService.start(cardIds);
    await madeLesson(study);

    const [first, second] = study.claude.requests.map(({ body }) => body as Request);
    expect(askedWords(first!)).toEqual(ALL);
    const question = first!.messages[0]!.content;
    expect(question).toContain("- 우산 (umbrella)");
    expect(question).toContain("TOPIK 1");
    expect(question).toContain("학교, 친구, 오늘");
    expect(question).not.toContain("문장");
    expect(question).not.toContain("Lesson");
    expect(first!.system).toContain("exactly 10");
    expect(first!.system).toContain("초급");

    expect(second!.messages[0]!.content).toContain("우산이 in sentence 2, card word 우산 (umbrella)");
  });

  it("gets at most 100 known words and 100 often seen words", async () => {
    study = createStudy([write(), check()]);
    const cardIds = reviewSix(study);
    const known = study.database.prepare("INSERT INTO known_words VALUES (?, ?, 'manual', NULL, 1, ?)");
    const seen = study.database.prepare("INSERT INTO exposure_log VALUES ('b1', ?, ?)");
    for (let index = 0; index < 130; index += 1) {
      known.run(`k${index}`, `k${index}`, index);
      seen.run(`s${index}`, 1);
    }
    study.cardLessonService.start(cardIds);
    await madeLesson(study);

    const words = (study.claude.requests[0]!.body as Request).messages[0]!.content.split("\n").at(-1)!.split(": ")[1]!.split(", ");
    expect(words).toHaveLength(200);
  });
});

describe("the lesson that is saved", () => {
  it("is a normal lesson with its name, its source and its marks, after two requests", async () => {
    const { asked, lesson, lessons, state } = await make(write(), check());
    expect(asked).toBe(2);
    expect(lessons).toBe(1);
    expect(state).toMatchObject({ status: "ready" });
    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    expect(lesson).toMatchObject({ itemTitle: `My words, ${today}`, cards: { wordCount: 6, missing: [] } });
    expect(lesson!.blocks).toHaveLength(10);
    expect(lesson!.provenanceDetail).toMatch(/^From your cards: 우산, 늦었어요, 빌려주세요, 창문, 조용해요, 젖었어요 · /);
  });

  it("marks only a whole word of the sentence, and each word for one card", async () => {
    const answer = lessonAnswer(ALL);
    // A part of a word, a word of another sentence, a card that does not exist, and a second card for one word.
    answer.sentences[0]!.words = [
      { cardWord: "우산", inSentence: "옷" },
      { cardWord: "우산", inSentence: "우산을" },
      { cardWord: "다른", inSentence: "비가" },
      { cardWord: "늦었어요", inSentence: "옷이" },
      { cardWord: "빌려주세요", inSentence: "옷이" },
    ];
    const { lesson } = await make(() => claudeAnswer(answer), check());
    expect(lesson!.blocks[0]!.cardWords).toEqual(["옷이"]);
  });

  it("does not mark a word that the check refuses, or does not name", async () => {
    // Link 10 is 늦었어요 in sentence 8. The links 4 and 14 are the ones of 빌려주세요.
    const refusedLinks = await make(write(), check({}, [10]));
    expect(refusedLinks.lesson!.blocks[7]!.cardWords).toEqual(["젖은"]);
    expect(refusedLinks.asked).toBe(2);
    study.database.close();

    const { asked, lesson } = await make(write(), check({ words: [{ number: 1, isSameWord: true }] }), write(), check({}, [4, 14]));
    expect(asked).toBe(4);
    expect(lesson!.cards).toEqual({ wordCount: 6, missing: ["빌려주세요"] });
  });

  it("keeps the level that Claude gives", async () => {
    const { asked, lessons } = await make(write(), check({ validationOutcome: "relabeled", validatedDifficulty: 2 }));
    expect([asked, lessons]).toEqual([2, 1]);
    expect(study.contentRepository.listLibraryItems().map(({ difficulty }) => difficulty)).toContain(2);
  });
});

describe("the second try", () => {
  it("comes when a word is missing, and the answer with more words wins", async () => {
    const { asked, lesson } = await make(write(["창문", "우산"]), check(), write(["창문"]), check());
    expect(asked).toBe(4);
    expect(lesson!.cards!.missing).toEqual(["창문"]);
  });

  it("keeps the first answer when both have the same number of words", async () => {
    const { lesson } = await make(write(["창문"]), check(), write(["우산"]), check());
    expect(lesson!.cards!.missing).toEqual(["창문"]);
  });

  it("comes when the number of sentences is wrong, but that alone does not stop the lesson", async () => {
    const { asked, lesson } = await make(write([], 8), check(), write([], 8), check());
    expect(asked).toBe(4);
    expect(lesson!.blocks).toHaveLength(8);
    study.database.close();
    expect((await make(write([], 9), check())).asked).toBe(2);
  });

  it("never saves a refused level, also when that answer has more words", async () => {
    const { lesson } = await make(write(), refused, write(["창문"]), check());
    expect(lesson!.cards!.missing).toEqual(["창문"]);
    study.database.close();
    const other = await make(write(["창문"]), check(), write(), refused);
    expect(other.lesson!.cards!.missing).toEqual(["창문"]);
  });

  it("keeps the first answer when the second try gets none", async () => {
    const { lessons } = await make(write(["창문"]), check(), () => claudeFailure(500));
    expect(lessons).toBe(1);
  });

  it("comes when a sentence has no card word, and the answer with fewer of them wins", async () => {
    // All words are still in the lesson.
    const emptyAt = (...places: number[]) => () => {
      const answer = lessonAnswer(ALL);
      places.forEach((place) => (answer.sentences[place - 1]!.words = []));
      return claudeAnswer(answer);
    };
    const { asked, lesson } = await make(emptyAt(1, 9), check(), emptyAt(9), check());
    expect(asked).toBe(4);
    expect((study.claude.requests[2]!.body as Request).messages[0]!.content).toContain("These sentences have no card word: 1, 9.");
    expect(lesson!.cards).toEqual({ wordCount: 6, missing: [] });
    expect(lesson!.blocks.filter(({ cardWords }) => !cardWords)).toHaveLength(1);
    study.database.close();

    const other = await make(emptyAt(9), check(), emptyAt(1, 9), check());
    expect(other.lesson!.blocks.filter(({ cardWords }) => !cardWords)).toHaveLength(1);
  });

  it("tells Claude what was wrong with the first sentences", async () => {
    const reason = "Sentence 3 is not natural.";
    await make(write(["창문"], 8), check({ validationOutcome: "rejected", validatedDifficulty: null, explanation: reason }), write(), check());
    const [first, , second] = study.claude.requests.map(({ body }) => (body as Request).messages[0]!.content);
    expect(first).not.toContain("not good enough");
    expect(second).toContain("3. 친구가 우산을 빌려줘요.");
    expect(second).toContain(reason);
    expect(second).toContain("8 sentences, not 10");
    expect(second).toMatch(/No sentence has .*: 창문\./);
    study.database.close();

    // Without enough words there was no check, so nothing is said about the level.
    await make(write(["우산", "창문", "늦었어요"]), write(), check());
    const again = (study.claude.requests[1]!.body as Request).messages[0]!.content;
    expect(again).toMatch(/No sentence has .*: 우산, 늦었어요, 창문\./);
  });

  it("does not come after a request that failed", async () => {
    const { asked, state } = await make(() => claudeFailure(500));
    expect(asked).toBe(1);
    expect(state).toEqual({ status: "failed", message: "Claude does not answer. Try again later.", canTryAgainNow: false });
  });
});

describe("when nothing can be saved", () => {
  it.each([
    ["the level", [write(), refused, write(), refused], 4, "The sentences did not fit your level."],
    ["too few words", [write(["우산", "창문", "늦었어요"])], 2, "Only 3 of the 6 words fit in the sentences."],
    [
      "the last answer had too few words",
      [write(), refused, write(["우산", "창문", "늦었어요", "젖었어요"])],
      3,
      "Only 2 of the 6 words fit in the sentences.",
    ],
  ])("says why: %s", async (_name, answers, requests, message) => {
    const { asked, lessons, state } = await make(...answers);
    expect(state).toEqual({ status: "failed", message, canTryAgainNow: true });
    expect(asked).toBe(requests);
    expect(lessons).toBe(0);
  });

  it("asks for fewer words when there are fewer cards", async () => {
    study = createStudy([() => claudeAnswer(lessonAnswer(["우산", "창문", "조용해요"], ["창문"])), check()]);
    study.cardLessonService.start(["우산", "창문", "조용해요"].map((word) => study.review(word, "good")));
    expect(await madeLesson(study)).toMatchObject({ status: "ready" });
  });

  it("says nothing about the program when the database fails", async () => {
    study = createStudy([write(), check()]);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const cardIds = reviewSix(study);
    study.database.exec("DROP TABLE lesson_card_marks");
    study.cardLessonService.start(cardIds);
    expect(await madeLesson(study)).toEqual({ status: "failed", message: "Something went wrong in Sona.", canTryAgainNow: true });
    // The lesson and its marks are saved together, or not at all.
    expect(study.contentRepository.listLibraryItems()).toHaveLength(1);
    expect(log).toHaveBeenCalled();
  });
});
