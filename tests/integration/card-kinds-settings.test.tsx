// @vitest-environment jsdom

import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { claudeFailure } from "../setup/claude.js";
import { createMeanings, goodAnswer, goodKind, hold, koreanWords, type Meanings } from "../setup/meanings.js";
import { closePages, openPages } from "../setup/real-pages.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  closePages();
  await server.close();
});

const offer = () => document.querySelector<HTMLElement>("[data-row=kinds]");
const offerText = () => [...(offer()?.querySelectorAll("p, button") ?? [])].map((one) => one.textContent!.trim()).join(" / ");
const button = (name: string) => within(offer()!).getByRole("button", { name });

async function open() {
  const page = await openPages(server, "/settings");
  await screen.findByText("Language of the meanings");
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 30))));
  return page;
}

describe("the offer", () => {
  it.each([
    [1, "1 card shows no kind of word", "Such as verb, and its basic form. Less than $0.01, once."],
    [53, "53 cards show no kind of word", "Such as verb, and its basic form. About $0.08, once."],
  ])("for %i cards", async (count, title, text) => {
    server.addCards(koreanWords(count));
    await open();
    expect(offerText()).toBe(`${title} / ${text} / Write the kinds`);
    expect(server.requests).toEqual([]);
  });

  it("is not there without a missing card", async () => {
    server.addCards(["coffee를"]);
    await open();
    expect(offer()).toBeNull();
  });

  it("stands under the one for the Indonesian texts, and each has its own work", async () => {
    server.addCards(koreanWords(2));
    await server.api("settings/setMeaningLanguage", "id");
    const { user } = await open();
    const texts = document.querySelector("[data-row=cards]")!;
    expect(texts.compareDocumentPosition(offer()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(button("Write the kinds"));
    await waitFor(() => expect(offerText()).toContain("All 2 cards are done"), { timeout: 4000 });
    expect(texts).toHaveTextContent("2 cards are still in English");
    expect(server.requests.map(({ kind }) => kind)).toEqual(["kinds"]);
  });
});

describe("the work", () => {
  it("shows the cards of this tap, then that all are done, and nothing after leaving", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.addCards(koreanWords(12));
    const gates = [hold(), hold()];
    server.answerWith(async (asked) => {
      await gates[server.requests.length - 1]!.gate;
      return goodAnswer(asked);
    });
    const { go, user } = await open();
    await user.click(button("Write the kinds"));
    await waitFor(() => expect(offerText()).toBe("Claude writes the kinds of words / 0 of 12 cards. You can leave this page. / Writing..."));

    gates[0]!.release();
    await waitFor(() => expect(server.requests).toHaveLength(2));
    await act(async () => void vi.advanceTimersByTime(2000));
    await waitFor(() => expect(offerText()).toContain("10 of 12 cards"));
    gates[1]!.release();
    await server.services.cardKindService.whenDone();
    await act(async () => void vi.advanceTimersByTime(2000));
    await waitFor(() =>
      expect(offerText()).toBe("All 12 cards are done / When Claude was not sure, a card shows no kind. A new card gets it when you add it."),
    );

    go("/library");
    await waitFor(() => expect(offer()).toBeNull());
    go("/settings");
    await screen.findByText("Language of the meanings");
    await act(async () => void vi.advanceTimersByTime(3000));
    expect(offer()).toBeNull();
  });

  it("that cannot start says so, and the offer stays", async () => {
    server.addCards(koreanWords(2));
    const { broken, user } = await open();
    broken.add("review/startCardKinds");
    await user.click(button("Write the kinds"));
    await waitFor(() => expect(offerText()).toContain("Sona cannot reach the server."));
    expect(button("Write the kinds")).toBeEnabled();
  });
});

describe("a stop", () => {
  it.each([
    ["before the first card", 0, "12 cards show no kind of word / Claude refused the key. Your cards stay as they are until then. / Try again"],
    ["after a group", 1, "2 cards show no kind of word / Claude refused the key. The 10 cards stay. / Write the rest"],
  ])("%s says why", async (_name, good, text) => {
    server.addCards(koreanWords(12));
    server.answerWith((asked) => (server.requests.length > good ? claudeFailure(401) : goodAnswer(asked)));
    await server.makeKinds();
    const { go } = await open();
    expect(offerText()).toBe(text);
    // Read, so the next visit has the normal offer.
    go("/library");
    await waitFor(() => expect(offer()).toBeNull());
    go("/settings");
    await waitFor(() => expect(offerText()).toContain("once. / Write the kinds"));
  });

  it("because of some bad answers offers the rest", async () => {
    server.addCards(koreanWords(10));
    server.answerWith(({ items }) => ({ cards: items.slice(2).map(goodKind) }));
    await server.makeKinds();
    const { user } = await open();
    expect(offerText()).toBe(
      "2 cards show no kind of word / Claude could not give a good answer. The other 8 cards stay. The rest is less than $0.01. / Write the rest",
    );
    server.answerWith(goodAnswer);
    await user.click(button("Write the rest"));
    await waitFor(() => expect(offerText()).toContain("All 10 cards are done"), { timeout: 4000 });
  });
});
