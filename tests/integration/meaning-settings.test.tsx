// @vitest-environment jsdom

import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentLines, forgetLines, loadLines } from "../../apps/renderer/lib/lesson-lines.js";
import { claudeFailure } from "../setup/claude.js";
import { createMeanings, goodAnswer, goodCard, hold, wordsOf, type Meanings } from "../setup/meanings.js";
import { closePages, openPages } from "../setup/real-pages.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  closePages();
  await server.close();
});

const INDONESIAN = { meaning: "payung", grammarPattern: null, grammarDetails: "Sopan.", sentenceTranslation: "Ini payungnya." };
const offer = () => document.querySelector<HTMLElement>("[data-row=cards]");
/** The title, the text and the button, each as one line. */
const offerText = () => [...(offer()?.querySelectorAll("p, button") ?? [])].map((one) => one.textContent!.trim()).join(" / ");
const choice = (name: string) => screen.getByRole("radio", { name });
const button = (name: string) => within(offer()!).getByRole("button", { name });

async function open(language: "en" | "id" = "id") {
  await server.api("settings/setMeaningLanguage", language);
  const page = await openPages(server, "/settings");
  await screen.findByText("Language of the meanings");
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))));
  return page;
}

describe("the switch", () => {
  it("is saved on the server at once, and asks Claude nothing", async () => {
    server.addCards(wordsOf(2));
    const { calls, user } = await open("en");
    expect(choice("English")).toBeChecked();
    expect(screen.getByText("Bahasa Indonesia")).toHaveAttribute("lang", "id");
    expect(offer()).toBeNull();
    await user.click(choice("Bahasa Indonesia"));
    await waitFor(() => expect(offerText()).toContain("2 cards are still in English"));
    expect(await server.api("settings/getStudyPreferences")).toMatchObject({ meaningLanguage: "id" });
    expect(calls.map(({ method }) => method)).not.toContain("review/startCardTexts");
    expect(server.requests).toEqual([]);
  });

  it("drops the lines of the word search, because their translations are in the other language", async () => {
    forgetLines();
    const { user } = await open("en");
    act(() => loadLines());
    await waitFor(() => expect(currentLines()).toMatchObject({ status: "ready", language: "en" }));
    await user.click(choice("Bahasa Indonesia"));
    await waitFor(() => expect(currentLines().status).toBe("none"));
  });

  it("goes back when it cannot be saved, and says so", async () => {
    const { broken, user } = await open("en");
    broken.add("settings/setMeaningLanguage");
    await user.click(choice("Bahasa Indonesia"));
    expect(await screen.findByText("Sona cannot reach the server.", { exact: false })).toBeVisible();
    expect(choice("English")).toBeChecked();
  });
});

describe("the offer", () => {
  it.each([
    [1, "1 card is still in English", "Less than $0.01, once. You can do it later."],
    [52, "52 cards are still in English", "About $0.16, once. You can do it later."],
    [81, "81 cards are still in English", "About $0.25, once. You can do it later."],
  ])("for %i cards", async (count, title, price) => {
    server.addCards(wordsOf(count));
    await open();
    expect(offerText()).toBe(`${title} / ${price} / Write Indonesian`);
  });

  it("in the other direction", async () => {
    server.addCards(wordsOf(3), INDONESIAN, "id");
    await open("en");
    expect(offerText()).toContain("3 cards are still in Indonesian");
    expect(button("Write English")).toBeEnabled();
  });

  it("says it in another way when a card has no meaning at all", async () => {
    server.addCards(["하나"]);
    server.addCards(["둘"], null);
    await open();
    expect(offerText()).toContain("2 cards have no Indonesian yet");
  });

  it("is not there without a missing card", async () => {
    server.addCards(wordsOf(2), INDONESIAN, "id");
    await open();
    expect(offer()).toBeNull();
  });
});

describe("the work", () => {
  it("shows the cards of this tap, then that all are ready, and nothing after leaving", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.addCards(wordsOf(12));
    server.addCards(["새말"], INDONESIAN, "id");
    const gates = [hold(), hold()];
    server.answerWith(async (asked) => {
      await gates[server.requests.length - 1]!.gate;
      return goodAnswer(asked);
    });
    const { go, user } = await open();
    await user.click(button("Write Indonesian"));
    await waitFor(() => expect(offerText()).toContain("0 of 12 cards. You can leave this page."));
    expect(offerText()).toContain("Claude writes the Indonesian");
    expect(button("Writing...")).toHaveAttribute("aria-disabled", "true");
    // The switch says only which language opens next.
    expect(choice("English")).toBeEnabled();

    gates[0]!.release();
    await waitFor(() => expect(server.requests).toHaveLength(2));
    await act(async () => void vi.advanceTimersByTime(2000));
    await waitFor(() => expect(offerText()).toContain("10 of 12 cards"));

    gates[1]!.release();
    await server.services.cardTextService.whenDone();
    await act(async () => void vi.advanceTimersByTime(2000));
    await waitFor(() => expect(offerText()).toBe("All 13 cards are in Indonesian / A new card gets its Indonesian when you add it."));

    go("/library");
    await waitFor(() => expect(offer()).toBeNull());
    go("/settings");
    await screen.findByText("Language of the meanings");
    await act(async () => void vi.advanceTimersByTime(3000));
    expect(offer()).toBeNull();
  });

  it("one ready card", async () => {
    server.addCards(["하나"]);
    const { user } = await open();
    await user.click(button("Write Indonesian"));
    await waitFor(() => expect(offerText()).toContain("Your card is in Indonesian"), { timeout: 4000 });
  });

  it("is still there when the page opens in the middle, also after the other choice", async () => {
    server.addCards(wordsOf(3));
    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await server.api("review/startCardTexts", "id");
    await open("en");
    expect(offerText()).toContain("Claude writes the Indonesian");
    release();
    await server.services.cardTextService.whenDone();
  });

  it("that cannot start says so, and the offer stays", async () => {
    server.addCards(wordsOf(2));
    const { broken, user } = await open();
    broken.add("review/startCardTexts");
    await user.click(button("Write Indonesian"));
    await waitFor(() => expect(offerText()).toContain("Sona cannot reach the server."));
    expect(button("Write Indonesian")).toBeEnabled();
    expect(server.requests).toEqual([]);
  });
});

describe("a stop", () => {
  it.each([
    ["before the first card", 12, 0, () => claudeFailure(401), "12 cards are still in English / Claude refused the key. Your cards show English until then. / Try again"],
    ["after a group", 12, 1, () => claudeFailure(401), "2 cards are still in English / Claude refused the key. The 10 cards stay. / Write the rest"],
  ])("%s says why", async (_name, count, good, fail, text) => {
    server.addCards(wordsOf(count));
    server.answerWith((asked) => (server.requests.length > good ? fail() : goodAnswer(asked)));
    await server.make("id");
    await open();
    expect(offerText()).toBe(text);
  });

  it("because of some bad answers says how many are good, and what the rest costs", async () => {
    server.addCards(wordsOf(10));
    server.answerWith((asked) => ({ cards: asked.items.map((item, index) => goodCard(item, index < 2 ? "en" : "id")) }));
    await server.make("id");
    const { user } = await open();
    expect(offerText()).toBe(
      "2 cards are still in English / Claude could not give a good answer. The other 8 cards stay. The rest is less than $0.01. / Write the rest",
    );
    server.answerWith(goodAnswer);
    await user.click(button("Write the rest"));
    await waitFor(() => expect(offerText()).toContain("All 10 cards are in Indonesian"), { timeout: 4000 });
  });

  it("after a restart says where", async () => {
    server.addCards(wordsOf(3));
    const work = { status: "writing", language: "id", total: 52, done: 30 };
    server.services.settingsRepository.saveCardTextsWork(work as never, Date.now());
    const { directory } = server;
    await server.close(true);
    server = await createMeanings(directory);
    await open();
    expect(offerText()).toBe("3 cards are still in English / Sona stopped at 30 of 52 cards. The 30 cards stay. The rest is less than $0.01. / Write the rest");
    expect(server.requests).toEqual([]);
  });

  it("is over when the owner has read it and leaves, and only for this language", async () => {
    server.addCards(wordsOf(2));
    server.addCards(["새말"], INDONESIAN, "id");
    server.answerWith(() => claudeFailure(401));
    await server.make("id");
    const { go, user } = await open("en");
    expect(offerText()).toContain("1 card is still in Indonesian");
    expect(offerText()).not.toContain("refused");
    await user.click(choice("Bahasa Indonesia"));
    await waitFor(() => expect(offerText()).toContain("Claude refused the key."));
    go("/library");
    await waitFor(() => expect(offer()).toBeNull());
    go("/settings");
    await waitFor(() => expect(offerText()).toBe("2 cards are still in English / Less than $0.01, once. You can do it later. / Write Indonesian"));
  });
});

describe("Clear", () => {
  it("says that it is for both languages", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(
      await screen.findByText(
        "This deletes the answers, the breakdowns and the prepared lines in both languages, and the meanings of all lines. Sona asks the AI again when you need them. Your cards and lessons stay as they are.",
      ),
    ).toBeVisible();
  });
});
