// @vitest-environment jsdom

import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, goodAnswer, wordsOf, type Meanings } from "../setup/meanings.js";
import { findPlay } from "../setup/media.js";
import { closePages, openPages, wrongLanguages } from "../setup/real-pages.js";
import { says } from "../setup/text.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  closePages();
  await server.close();
});

const LINES = ["비가 많이 와요.", "우산이 문 옆에 있어요.", "우리 같이 천천히 가요."];
const LINE = (number: number) => `Ini kalimat yang bagus. (${number})`;
const setLanguage = (language: string) => server.api("settings/setMeaningLanguage", language);
const note = () => screen.getByRole("complementary");
const press = (page: { user: any }, name: string | RegExp) => page.user.click(screen.getByRole("button", { name }));

async function openLesson(language: "en" | "id", lines = LINES) {
  await setLanguage(language);
  const lesson = server.lesson(lines);
  const page = await openPages(server, `/lessons/${lesson.id}`);
  await findPlay();
  return { ...page, ...lesson };
}

describe("Reading in Indonesian", () => {
  it("has the word, its grammar and the new card in Indonesian", async () => {
    const page = await openLesson("id");
    await press(page, "비가");
    expect(await within(note()).findByText(says("arti 비가"))).toBeVisible();
    await press(page, "Explain grammar");
    expect(await within(note()).findByText("Ini tentang akhiran kata itu.")).toBeVisible();
    expect(wrongLanguages()).toEqual([]);

    await press(page, "Add to deck");
    await within(note()).findByText("In your deck");
    expect(page.inputOf("reading/addToDeck")).toMatchObject({ language: "id", meaning: "arti 비가" });
    const id = server.database.prepare("SELECT id FROM review_cards").pluck().get() as string;
    expect(server.sides(id).id).toEqual({
      meaning: "arti 비가",
      grammarPattern: "요",
      grammarDetails: "Sopan. Ini tentang akhiran kata itu.",
      sentenceTranslation: "Ini kalimat yang bagus.",
    });
    expect(server.sides(id).en.meaning).toBeNull();
  });

  it("shows what the line means, with the button, E and ㄷ, and the word note then has the same text", async () => {
    const page = await openLesson("id");
    expect(screen.getByRole("button", { name: "Meaning of this line" })).toHaveTextContent("Meaning");
    await press(page, "Meaning of this line");
    expect(await within(note()).findByText(LINE(1))).toBeVisible();
    expect(within(note()).getByRole("heading", { name: "Meaning" })).toBeVisible();
    expect(wrongLanguages()).toEqual([]);
    for (const key of ["e", "ㄷ"]) {
      await page.user.keyboard("{Escape}");
      expect(within(note()).queryByText(LINE(1))).toBeNull();
      await page.user.keyboard(key);
      expect(await within(note()).findByText(LINE(1))).toBeVisible();
    }
    expect(server.requests).toHaveLength(1);

    await press(page, "비가");
    expect(await within(note()).findByText(says("arti 비가"))).toBeVisible();
    expect(within(note()).getByText(LINE(1))).toBeVisible();
  });

  it("never shows the English in the place of a missing answer", async () => {
    const page = await openLesson("id");
    const [blockId] = page.blockIds;
    await server.api("reading/ensureLineText", { blockId, language: "en" });
    await server.api("reading/lookupWord", { blockId, token: "비가", tokenIndex: 0, sentenceContext: LINES[0], language: "en" });
    server.answerWith((asked) => goodAnswer({ ...asked, language: "en" }));
    const failed = "Claude could not give a good answer. Try again.";
    await press(page, "비가");
    expect(await within(note()).findByText(failed)).toBeVisible();
    await page.user.keyboard("e");
    await waitFor(() => expect(within(note()).getByText(failed)).toBeVisible());
    expect(note().textContent).not.toMatch(/meaning 비가|good sentence/);
    expect(server.rowsOf("line_indonesian")).toEqual([]);
  });

  it("keeps an open lesson in its language when the switch changes, and the next lesson has the new one", async () => {
    const next = server.lesson(LINES);
    const page = await openLesson("id");
    await setLanguage("en");
    await press(page, "비가");
    expect(await within(note()).findByText(says("arti 비가"))).toBeVisible();
    await press(page, "Add to deck");
    await within(note()).findByText("In your deck");
    expect(page.inputOf("reading/addToDeck").language).toBe("id");
    await page.user.keyboard("e");
    expect(await within(note()).findByText(LINE(1))).toBeVisible();

    page.go(`/lessons/${next.id}`);
    await waitFor(() => expect(page.inputOf("reading/getReadingSession")).toMatchObject({ contentItemId: next.id, language: "chosen" }));
    await findPlay();
    await press(page, "비가");
    expect(await within(note()).findByText(says("meaning 비가"))).toBeVisible();
  });
});

describe("Reading in English", () => {
  it("has the new names, and everything else as before", async () => {
    const page = await openLesson("en");
    expect(screen.getByText("Press E to see what the line means.")).toBeInTheDocument();
    await press(page, "Meaning of this line");
    expect(await within(note()).findByText("This is the good sentence. (1)")).toBeVisible();
    await press(page, "비가");
    expect(await within(note()).findByText(says("meaning 비가"))).toBeVisible();
    expect(server.requests.map(({ language }) => language)).toEqual(["en", "en"]);
    expect(document.querySelectorAll('[lang="id"]')).toHaveLength(0);
  });
});

describe("Listen and build", () => {
  async function openRound(language: "en" | "id", withText: boolean) {
    await setLanguage(language);
    const { blockIds } = server.lesson(LINES.slice(1, 2));
    await server.api("reading/ensureBlockAudio", { blockId: blockIds[0], speed: "slow" });
    await server.api("reading/flushExposureLog", { entries: [{ blockId: blockIds[0], token: "우산이", seenAt: 1 }] });
    if (withText) {
      await server.api("reading/ensureLineText", { blockId: blockIds[0], language: "id" });
    }
    const page = await openPages(server, "/listen");
    await page.user.click(await screen.findByRole("button", { name: /^Play the line/ }));
    const audio = document.querySelector("audio")!;
    Object.defineProperty(audio, "ended", { configurable: true, value: true });
    await act(async () => void audio.dispatchEvent(new Event("ended")));
    await page.user.click(await screen.findByRole("button", { name: "Show the line" }));
    return page;
  }

  it("shows the saved Indonesian", async () => {
    await openRound("id", true);
    expect(await screen.findByText(LINE(1))).toBeVisible();
    expect(server.requests).toHaveLength(1);
    expect(wrongLanguages()).toEqual([]);
  });

  it("asks for it with the button Meaning, in the language of the round", async () => {
    const page = await openRound("id", false);
    const button = await screen.findByRole("button", { name: "Meaning" });
    await setLanguage("en");
    await page.user.click(button);
    expect(await screen.findByText(LINE(1))).toBeVisible();
    expect(server.requests.map(({ language }) => language)).toEqual(["id"]);
  });

  it("does not show the Indonesian in a round in English", async () => {
    await openRound("en", true);
    expect(await screen.findByRole("button", { name: "Meaning" })).toBeVisible();
    expect(screen.queryByText(LINE(1))).toBeNull();
  });
});

describe("the other pages in Indonesian", () => {
  const TEXTS = { meaning: "payung ini", grammarPattern: null, grammarDetails: null, sentenceTranslation: null };

  it("Today, with the first card and the last words", async () => {
    server.addCards(["우산이", "배가"], TEXTS, "id");
    server.addCards(["바다가"]);
    await setLanguage("id");
    await openPages(server, "/");
    expect((await screen.findAllByText("payung ini")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("umbrella").length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Still in/)).toBeNull();
    expect(wrongLanguages()).toEqual([]);
  });

  it("a lesson from cards, with a card in the other language and no sign", async () => {
    for (const reviewCardId of [...server.addCards(["우산이"], TEXTS, "id"), ...server.addCards(["배가", "바다가"])]) {
      await server.api("review/submitRating", { reviewCardId, rating: "good" });
    }
    await setLanguage("id");
    const { inputOf, user } = await openPages(server, "/library/add/cards");
    expect((await screen.findAllByText("payung ini")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Still in/)).toBeNull();
    expect(wrongLanguages()).toEqual([]);
    server.answerWith(() => ({ sentences: [] }));
    await user.click(screen.getByRole("button", { name: /^Make \d+ sentences/ }));
    await waitFor(() => expect(inputOf("content/startCardLesson")).toMatchObject({ language: "id" }));
    await server.services.cardLessonService.whenDone();
  });

  it("Settings and Add a lesson", async () => {
    server.addCards(wordsOf(2));
    await setLanguage("id");
    const { go } = await openPages(server, "/settings");
    await screen.findByText("2 cards are still in English");
    expect(wrongLanguages()).toEqual([]);
    go("/library/add/practice");
    expect(await screen.findByText(/^English, Indonesian or Korean\./)).toBeVisible();
  });
});
