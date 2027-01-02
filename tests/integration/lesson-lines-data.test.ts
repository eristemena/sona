import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, type Meanings } from "../setup/meanings.js";
import { HOST } from "../setup/web-server.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(() => server.close());

const ask = (language = "en") => server.api("content/listLines", { language });
const LINES = ["우산이 좋아요.", "비가 와요."];
const lookUp = (blockId: string, token: string, sentenceContext: string, language = "en") =>
  server.api("reading/lookupWord", { blockId, token, tokenIndex: 0, sentenceContext, language });

describe("all lines at once", () => {
  it("gives each line with its number, in the order of the lesson", async () => {
    const one = server.lesson(LINES);
    const two = server.lesson(["집에 가요."]);
    // After an edit, the saved numbers can have a hole.
    server.database.prepare("UPDATE content_blocks SET sentence_ordinal = 7 WHERE id = ?").run(one.blockIds[1]);
    const { language, lines, words } = await ask();
    expect(language).toBe("en");
    expect(lines.filter(({ lessonId }: { lessonId: string }) => lessonId === one.id)).toEqual([
      { lessonId: one.id, number: 1, korean: LINES[0], text: null },
      { lessonId: one.id, number: 2, korean: LINES[1], text: null },
    ]);
    expect(lines).toContainEqual({ lessonId: two.id, number: 1, korean: "집에 가요.", text: null });
    expect(words).toEqual([]);
  });

  it("has the saved translation of the asked language, and asks Claude for nothing", async () => {
    const { blockIds } = server.lesson(LINES);
    await server.api("reading/ensureLineText", { blockId: blockIds[0], language: "id" });
    const requests = server.requests.length;
    expect((await ask("id")).lines[0].text).toContain("Ini kalimat yang bagus.");
    expect((await ask("en")).lines[0].text).toBeNull();
    await server.api("settings/setMeaningLanguage", "id");
    expect(await ask("chosen")).toMatchObject({ language: "id", lines: [{ text: expect.stringContaining("Ini") }, {}] });
    expect(server.requests).toHaveLength(requests);
  });

  it("leaves out the translation of an older text", async () => {
    const { blockIds } = server.lesson(LINES);
    await server.api("reading/ensureLineText", { blockId: blockIds[0], language: "en" });
    server.database.prepare("UPDATE content_blocks SET korean = '새 문장.' WHERE id = ?").run(blockIds[0]);
    expect((await ask()).lines[0]).toMatchObject({ korean: "새 문장.", text: null });
  });
});

describe("the basic forms that Sona knows", () => {
  it("come from words that were looked up, in both languages, with their line", async () => {
    const { blockIds, id } = server.lesson([...LINES, LINES[0]!]);
    await lookUp(blockIds[0]!, "우산이", LINES[0]!);
    await lookUp(blockIds[1]!, "비가", LINES[1]!, "id");
    const { words } = await ask();
    expect(words).toHaveLength(2);
    expect(words).toContainEqual({
      word: "우산이",
      basicForm: "우산이",
      kind: "noun",
      lines: [{ lessonId: id, number: 1 }, { lessonId: id, number: 3 }],
    });
    expect(words).toContainEqual({ word: "비가", basicForm: "비가", kind: "noun", lines: [{ lessonId: id, number: 2 }] });
  });

  it("come from cards too, and not when the kind is unclear", async () => {
    const [first, second] = server.addCards(["우산을", "비가"]);
    const save = server.database.prepare(
      "INSERT OR REPLACE INTO card_word_types (review_card_id, kind, basic_form, created_at, updated_at) VALUES (?, ?, ?, 1, 1)",
    );
    save.run(first, "noun", "우산");
    save.run(second, "unclear", "");
    const { words } = await ask();
    expect(words).toEqual([{ word: "우산을", basicForm: "우산", kind: "noun", lines: [] }]);
  });

  it("leave out an answer that cannot be right", async () => {
    const { blockIds } = server.lesson(LINES);
    server.answerWith((asked) => ({
      surface: "우산이", meaning: "umbrella", romanization: "usani", pattern: "이", register: "polite", sentence_translation: "Good.",
      wordKind: "noun", basicForm: asked.kind === "word" ? "사과" : "우산", basicMeaning: "",
    }));
    await lookUp(blockIds[0]!, "우산이", LINES[0]!);
    expect((await ask()).words).toEqual([]);
  });
});

describe("the request", () => {
  it("takes only the language", async () => {
    expect((await server.post("content/listLines", { language: "en", search: "우산" })).statusCode).toBe(400);
    expect((await server.post("content/listLines", { language: "ko" })).statusCode).toBe(400);
    expect((await server.post("content/listLines")).statusCode).toBe(400);
  });

  it("needs a login", async () => {
    const answer = await server.app.inject({
      method: "POST", url: "/api/content/listLines", headers: { host: HOST }, payload: { input: { language: "en" } },
    });
    expect(answer.statusCode).toBe(401);
  });
});
