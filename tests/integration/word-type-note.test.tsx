// @vitest-environment jsdom

import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WordType } from "../../packages/domain/src/content/word-type.js";
import { openLesson } from "../setup/lesson.js";
import { createMeanings, goodAnswer, hold, type Asked, type Meanings } from "../setup/meanings.js";
import { closePages, openPages, wrongLanguages } from "../setup/real-pages.js";
import { says } from "../setup/text.js";

const SENTENCES = ["요즘 바빠요?"];
const BUSY: WordType = { kind: "adjective", basicForm: "바쁘다", meaning: "sibuk" };
const answerFor = (token: string, more: object = {}) => ({
  canonicalForm: token, surface: token, meaning: `arti ${token}`, romanization: "", pattern: "akhiran 요", register: "sopan",
  sentenceTranslation: "Ini kalimat.", grammarExplanation: null, cacheState: "fresh" as const, modelId: "m", ...more,
});

/** A lesson with an answer of before, and the line comes when the test says so. */
async function openOldWord(more: object = {}) {
  const page = await openLesson({ sentences: SENTENCES, language: "id" });
  const waiting = new Map<string, { resolve: (type: WordType | null) => void; reject: (error: Error) => void }>();
  const ensureWordType = vi.fn(
    ({ token }: { token: string }) => new Promise<WordType | null>((resolve, reject) => waiting.set(token, { resolve, reject })),
  );
  Object.assign(page.reading, { ensureWordType });
  page.reading.lookupWord.mockImplementation(async ({ token }: { token: string }) => answerFor(token, more) as any);
  await page.press("바빠요");
  const note = screen.getByRole("complementary", { name: "Word note" });
  return {
    ...page,
    ensureWordType,
    note,
    give: (token: string, type: WordType | null) => act(async () => waiting.get(token)!.resolve(type)),
    fail: (token: string) => act(async () => waiting.get(token)!.reject(new Error("Claude does not answer."))),
    place: () => note.querySelector("[data-word-type]"),
  };
}

describe("the line in the word note", () => {
  afterEach(cleanup);

  it("stands between the meaning and the pattern, and asks nothing", async () => {
    const { ensureWordType, note } = await openOldWord({ wordType: BUSY });
    const line = within(note).getByText(says("kata sifat, dari 바쁘다 (sibuk)"));
    expect(within(note).getByText(says("arti 바빠요")).compareDocumentPosition(line)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(line.compareDocumentPosition(within(note).getByText(says("akhiran 요")))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(line.closest("[lang]")!.getAttribute("lang")).toBe("id");
    expect(within(line).getByText("바쁘다").closest("[lang]")!.getAttribute("lang")).toBe("ko");
    expect(line.closest("[aria-live=polite]")).not.toBeNull();
    expect(ensureWordType).not.toHaveBeenCalled();
  });

  it("takes no place when the word has none", async () => {
    const { ensureWordType, place } = await openOldWord({ wordType: null });
    expect(place()).toBeNull();
    expect(ensureWordType).not.toHaveBeenCalled();
  });

  it("comes into its free place in the open note, and nothing else changes", async () => {
    const { ensureWordType, give, note, place } = await openOldWord();
    expect(place()).toHaveTextContent("");
    const before = note.textContent;
    expect(ensureWordType).toHaveBeenCalledExactlyOnceWith({
      blockId: "s1", token: "바빠요", tokenIndex: 1, sentenceContext: SENTENCES[0], language: "id",
    });
    const free = place();
    const room = free!.className;
    expect(room).toContain("min-h-[2lh]");
    await give("바빠요", BUSY);
    expect(place()).toBe(free);
    expect(free!.className).toBe(room);
    expect(place()).toHaveTextContent("kata sifat, dari 바쁘다 (sibuk)");
    expect(note.textContent!.replace("kata sifat, dari 바쁘다 (sibuk)", "")).toBe(before);
  });

  it.each(["none", "failure"])("keeps the free place empty after %s, without an error", async (what) => {
    const { fail, give, place } = await openOldWord();
    await (what === "none" ? give("바빠요", null) : fail("바빠요"));
    expect(place()).toHaveTextContent("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("that comes late does not show at another word", async () => {
    const { give, place, press } = await openOldWord();
    await press("요즘");
    await give("바빠요", BUSY);
    expect(place()).toHaveTextContent("");
    await give("요즘", { kind: "noun", basicForm: "요즘", meaning: null });
    expect(place()).toHaveTextContent("kata benda");
  });

  it("does not wait for a word without an answer", async () => {
    const { ensureWordType, place, press, reading } = await openOldWord({ wordType: null });
    reading.lookupWord.mockRejectedValue(new Error("no"));
    await press("요즘");
    expect(place()).toBeNull();
    expect(ensureWordType).not.toHaveBeenCalled();
  });

  it("stays when the grammar comes, and can come with it", async () => {
    const { place, press, reading } = await openOldWord();
    reading.explainGrammar.mockImplementation(async ({ token }: { token: string }) => answerFor(token, { grammarExplanation: "Ini tentang 요.", wordType: BUSY }) as any);
    await press("Explain grammar");
    expect(place()).toHaveTextContent("kata sifat, dari 바쁘다 (sibuk)");
  });
});

describe("the line on a card", () => {
  let server: Meanings;
  afterEach(async () => {
    closePages();
    await server.close();
  });
  const LINES = { en: "adjective, from 바쁘다 (to be busy)", id: "kata sifat, dari 바쁘다 (sibuk)" };
  const busy = (asked: Asked) => ({
    ...goodAnswer(asked),
    ...((asked.kind === "word" || asked.kind === "type") && { wordKind: "adjective", basicForm: "바쁘다", basicMeaning: asked.language === "en" ? "to be busy" : "sibuk" }),
  });

  it.each(["en", "id"] as const)("is under the meaning on the back in %s, never on the front", async (language) => {
    server = await createMeanings();
    server.answerWith(busy);
    const [blockId] = server.lesson(SENTENCES).blockIds;
    const word = { blockId, token: "바빠요", tokenIndex: 1, sentenceContext: SENTENCES[0], language };
    const { meaning } = await server.api("reading/lookupWord", word);
    await server.api("reading/addToDeck", { blockId, token: "바빠요", sentenceContext: SENTENCES[0], language, canonicalForm: "바빠요", meaning });
    await server.api("settings/setMeaningLanguage", language);

    const { user } = await openPages(server, "/review");
    const show = await screen.findByRole("button", { name: "Show the meaning" });
    expect(screen.queryByText(says(LINES[language]))).toBeNull();
    expect(document.body.textContent).not.toContain("바쁘다");
    await user.click(show);
    expect(screen.getByText(says(LINES[language]))).toBeVisible();
    expect(wrongLanguages()).toEqual([]);
  });

  it("is in the language of the card when the round is in the other one", async () => {
    server = await createMeanings();
    server.answerWith(busy);
    const [blockId] = server.lesson(SENTENCES).blockIds;
    const word = { blockId, token: "바빠요", sentenceContext: SENTENCES[0], language: "en" };
    const { meaning } = await server.api("reading/lookupWord", { ...word, tokenIndex: 1 });
    await server.api("reading/addToDeck", { ...word, canonicalForm: "바빠요", meaning });
    await server.api("settings/setMeaningLanguage", "id");

    const { user } = await openPages(server, "/review");
    await user.click(await screen.findByRole("button", { name: "Show the meaning" }));
    const line = screen.getByText(says(LINES.en));
    expect(line).toBeVisible();
    expect(line.compareDocumentPosition(screen.getByText("Still in English"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("is not there for an old card, and the card looks as before", async () => {
    server = await createMeanings();
    server.addCards(["우산이"]);
    const { user } = await openPages(server, "/review");
    await user.click(await screen.findByRole("button", { name: "Show the meaning" }));
    expect(screen.getByText("umbrella")).toBeVisible();
    expect(document.querySelector("[data-word-type]")).toBeNull();
  });

  it("comes into the real note of a word from before", async () => {
    server = await createMeanings();
    server.answerWith(busy);
    const { blockIds, id } = server.lesson(SENTENCES);
    await server.api("settings/setMeaningLanguage", "id");
    await server.api("reading/lookupWord", { blockId: blockIds[0], token: "바빠요", tokenIndex: 1, sentenceContext: SENTENCES[0], language: "id" });
    server.database.exec("UPDATE annotations_indonesian SET response_json = json_remove(response_json, '$.wordKind', '$.basicForm', '$.basicMeaning')");
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, busy(one)));

    const { user } = await openPages(server, `/lessons/${id}`);
    await user.click(await screen.findByRole("button", { name: "바빠요" }));
    expect(await screen.findByText(says("arti 바빠요"))).toBeVisible();
    expect(screen.queryByText(says(LINES.id))).toBeNull();
    release();
    expect(await screen.findByText(says(LINES.id))).toBeVisible();
    expect(wrongLanguages()).toEqual([]);
  });
});
