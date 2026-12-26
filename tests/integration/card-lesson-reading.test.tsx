// @vitest-environment jsdom

import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { openLesson } from "../setup/lesson.js";
import { says } from "../setup/text.js";

afterEach(cleanup);

const SENTENCES = ["저는 우산이 없어요.", "친구가 우산을 빌려줘요.", "내일은 비가 안 와요."];
const CARD_WORDS = [["우산이"], ["우산을", "빌려줘요"]];

const openCards = (options: Parameters<typeof openLesson>[0] = {}) =>
  openLesson({ sentences: SENTENCES, cardWords: CARD_WORDS, cards: { wordCount: 6, missing: ["창문"] }, ...options });

const word = (name: string) => screen.getByRole("button", { name });
const lines = (name: string) => word(name).querySelectorAll("[data-pen-line]").length;

describe.each([true, false])("a lesson from cards, squares: %s", (squares) => {
  it("has a line under each card word, with its ending and without the full stop", async () => {
    const { container } = await openCards({ squares });
    expect(container.querySelectorAll("[data-sentence] [data-pen-line]")).toHaveLength(3);
    for (const name of ["우산이, from your cards", "우산을, from your cards", "빌려줘요, from your cards"]) {
      expect(lines(name)).toBe(1);
    }
    expect(lines("비가")).toBe(0);
  });

  it("shows the circle and not the line while the note is open", async () => {
    const { press, user } = await openCards({ squares });
    const name = "우산을, from your cards";
    await press(name);
    expect(lines(name)).toBe(0);
    expect(word(name).querySelectorAll(".draw-circle")).toHaveLength(1);
    await user.keyboard("{Escape}");
    expect(lines(name)).toBe(1);
  });
});

describe("above the first sentence", () => {
  it("says what the line is, and which words are missing", async () => {
    await openCards();
    expect(
      screen.getByText(says("Words with a red line are from your cards. 5 of 6 words are in this lesson. Not here: 창문")),
    ).toBeVisible();
  });

  it("does not count when all words are there", async () => {
    await openCards({ cards: { wordCount: 6, missing: [] } });
    expect(screen.getByText(says("Words with a red line are from your cards."))).toBeVisible();
  });

  it("says nothing in another lesson", async () => {
    const { container } = await openLesson();
    expect(screen.queryByText(/from your cards/)).toBeNull();
    expect(container.querySelector("[data-pen-line]")).toBeNull();
  });
});

describe("the word note", () => {
  const inDeck = { canonicalForm: "우산", eligibility: "already-in-deck", reviewCardId: "c1", knownWordSource: null, lessonCardWord: "우산" };

  it("names the card when it has another ending, and does not offer to add it", async () => {
    const { press, reading } = await openCards();
    reading.getWordStudyStatus.mockResolvedValue(inDeck);
    await press("우산을, from your cards");
    expect(await screen.findByText(says("From your cards: 우산"))).toBeVisible();
    expect(screen.getByText("In your deck")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add to deck" })).toBeNull();
    expect(reading.getWordStudyStatus).toHaveBeenCalledWith({ blockId: "s2", canonicalForm: "우산을", surface: "우산을" });
  });

  it("does not repeat the same word", async () => {
    const { press, reading } = await openCards();
    reading.getWordStudyStatus.mockResolvedValue({ ...inDeck, lessonCardWord: "우산을" });
    await press("우산을, from your cards");
    expect(await screen.findByText("From your cards")).toBeVisible();
  });

  it("leaves it out when the card is gone", async () => {
    const { press } = await openCards();
    await press("우산을, from your cards");
    expect(await screen.findByRole("button", { name: "Add to deck" })).toBeVisible();
    expect(screen.queryByText("From your cards")).toBeNull();
  });

  it("Undo is for the word of the card", async () => {
    const { clearKnownWord, press, reading } = await openCards();
    reading.getWordStudyStatus.mockResolvedValue({ ...inDeck, eligibility: "known-word", reviewCardId: null });
    await press("우산을, from your cards");
    expect(await screen.findByText("You know this word.")).toBeVisible();
    reading.getWordStudyStatus.mockResolvedValue(inDeck);
    await press("Undo");
    expect(clearKnownWord).toHaveBeenCalledWith({ canonicalForm: "우산", reviewCardId: null });
    expect(await screen.findByText("In your deck")).toBeVisible();
  });

  it("shows the state of now when the word was saved or known in the meantime", async () => {
    const { press, reading } = await openCards();
    await press("우산을, from your cards");
    await screen.findByRole("button", { name: "Add to deck" });
    reading.addToDeck.mockResolvedValue({ disposition: "known-word-blocked", reviewCardId: null, message: "You know this word." });
    reading.getWordStudyStatus.mockResolvedValue({ ...inDeck, eligibility: "known-word", reviewCardId: null });
    await press("Add to deck");
    await waitFor(() => expect(screen.getByRole("button", { name: "Undo" })).toBeVisible());
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => undefined);
  });
});
