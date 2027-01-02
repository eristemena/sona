// @vitest-environment jsdom

import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { refreshNumbers } from "../../apps/renderer/lib/use-return.js";
import { createMeanings, hold, type Meanings } from "../setup/meanings.js";
import { closePages, openPages } from "../setup/real-pages.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  closePages();
  await server.close();
});

const word = (name: string) => screen.findByRole("heading", { name });
const text = (name: string) => screen.findByText(name);
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 80)));
const all = (sql: string) => server.database.prepare(sql).pluck().all();
const ends = () => all("SELECT cards_reviewed FROM study_sessions ORDER BY rowid");
const setDue = (id: string, at: number) => server.database.prepare("UPDATE review_cards SET due_at = ? WHERE id = ?").run(at, id);
const LATER = Date.now() + 1e9;

async function openRound() {
  const page = await openPages(server, "/review");
  const click = async (name: string | RegExp) => page.user.click(await screen.findByRole("button", { name }));
  const open = async (name: string) => {
    await word(name);
    await click(/^Show the meaning/);
  };
  return {
    ...page,
    click,
    open,
    rate: async (name: string) => {
      await open(name);
      await click(/^Good/);
    },
    know: async (name: string) => {
      await word(name);
      await click("I know this word");
    },
    sent: (method: string) => page.calls.filter((call) => call.method === method).map(({ input }) => input),
  };
}

describe("the last card is a known word", () => {
  it("saves the end, Undo takes it back, and a rating saves it again", async () => {
    server.addCards(["빵", "물", "집"]);
    const { click, know, rate, sent } = await openRound();
    await rate("빵");
    await rate("물");
    await know("집");
    await text("Two words done.");
    expect(ends()).toEqual([2]);

    await click("Undo");
    await word("집");
    expect(ends()).toEqual([]);
    expect(all("SELECT surface FROM known_words")).toEqual([]);
    await know("집");
    await text("Two words done.");
    expect(ends()).toEqual([2]);

    await click("Undo");
    await rate("집");
    await text("Three words done.");
    await settle();
    expect(ends()).toEqual([3]);
    expect(sent("review/endRound")).toEqual([]);
  });

  it("Undo and 'Stop for now' leave no end", async () => {
    server.addCards(["빵", "물"]);
    const { click, know, rate } = await openRound();
    await rate("빵");
    await know("물");
    await text("One word done.");
    await click("Undo");
    await word("물");
    await click("Stop for now");
    await settle();
    expect(ends()).toEqual([]);
  });

  it("sends no end for a known word in the middle, or when no card was rated", async () => {
    server.addCards(["빵", "물", "집"]);
    const { know, sent } = await openRound();
    await know("빵");
    await know("물");
    await know("집");
    await text("No words to review now.");
    await settle();
    expect(ends()).toEqual([]);
    expect(all("SELECT study_date FROM study_days")).toEqual([]);

    closePages();
    server.addCards(["문", "책", "밥"]);
    const second = await openRound();
    await second.rate("문");
    await second.know("책");
    await second.rate("밥");
    await text("Two words done.");
    expect([...sent("review/markKnownWord"), ...second.sent("review/markKnownWord")].filter((input) => "sessionCompletion" in input)).toEqual([]);
    expect(ends()).toEqual([2]);
  });

  it("the answer gets lost, and the second tap leaves one end", async () => {
    server.addCards(["빵", "물"]);
    const { broken, click, know, rate, sent } = await openRound();
    await rate("빵");
    await word("물");
    await settle();
    broken.add("review/markKnownWord");
    await know("물");
    await screen.findByRole("alert");
    broken.clear();
    // The server did it all the same.
    await server.api("review/markKnownWord", sent("review/markKnownWord")[0]);
    await click("I know this word");
    await text("One word done.");
    expect(ends()).toEqual([1]);
    await click("Undo");
    await word("물");
    expect(ends()).toEqual([]);
  });
});

describe("a card becomes due at the end", () => {
  async function openWithLateCard() {
    const [, , , late] = server.addCards(["빵", "물", "집", "문"]);
    setDue(late!, LATER);
    const round = await openRound();
    return { ...round, comes: () => setDue(late!, Date.now() - 1) };
  }

  it("the end page stays after a known word, and the card comes with '1 more word'", async () => {
    const { click, comes, know, rate } = await openWithLateCard();
    await rate("빵");
    await rate("물");
    await word("집");
    await settle();
    comes();
    await know("집");
    await settle();
    expect(screen.getByText("Two words done.")).toBeVisible();
    await click("1 more word");
    await rate("문");
    await text("One word done.");
    expect(ends()).toEqual([2, 1]);
  });

  it("the end page stays after a rating too, and Undo still works", async () => {
    const { click, comes, know, rate } = await openWithLateCard();
    await know("빵");
    await rate("물");
    await word("집");
    await settle();
    comes();
    await rate("집");
    await settle();
    expect(screen.getByText("Two words done.")).toBeVisible();
    await click("Undo");
    await word("집");
    expect(ends()).toEqual([]);
    // Now it was in the list before the end, so it takes the free place.
    await rate("집");
    await rate("문");
    await text("Three words done.");
    await settle();
    expect(ends()).toEqual([3]);
  });

  it("and when Sona comes back after a while", async () => {
    const { comes, know, rate } = await openWithLateCard();
    await rate("빵");
    await know("물");
    await rate("집");
    await text("Two words done.");
    await settle();
    comes();
    act(() => refreshNumbers());
    expect(await screen.findByRole("button", { name: "1 more word" })).toBeVisible();
    expect(screen.getByText("Two words done.")).toBeVisible();
  });

  it("'No words to review now.' shows it at once, as before", async () => {
    const [, late] = server.addCards(["빵", "문"]);
    setDue(late!, LATER);
    const { know } = await openRound();
    await word("빵");
    await settle();
    setDue(late!, Date.now() - 1);
    await know("빵");
    await word("문");
  });
});

describe("the last card is gone", () => {
  const rateElsewhere = (id: string) => server.api("review/submitRating", { reviewCardId: id, rating: "easy" });
  const remove = (id: string) => void server.database.prepare("DELETE FROM review_cards WHERE id = ?").run(id);

  it.each([
    ["rated in another tab", rateElsewhere, "This card was already reviewed."],
    ["deleted", remove, "This card is not there any more."],
  ])("%s: the end is saved once", async (_name, change, reason) => {
    const [, , last] = server.addCards(["빵", "물", "집"]);
    const { click, open, rate, sent } = await openRound();
    await rate("빵");
    await rate("물");
    await open("집");
    await settle();
    await change(last!);
    await click(/^Good/);
    expect(await screen.findByRole("alert")).toHaveTextContent(reason);
    expect(screen.getByText("Two words done.")).toBeVisible();
    await settle();
    expect(ends()).toEqual([2]);
    expect(sent("review/endRound")).toEqual([{ startedAt: expect.any(Number), cardsReviewed: 2 }]);
  });

  it("not in the new list: the end is saved, and Undo of the rating before takes it back", async () => {
    const [, , last] = server.addCards(["빵", "물", "집"]);
    const { click, open, rate } = await openRound();
    await rate("빵");
    await open("물");
    await settle();
    setDue(last!, LATER);
    await click(/^Good/);
    await text("Two words done.");
    await settle();
    expect(ends()).toEqual([2]);

    await click("Undo");
    await word("물");
    expect(ends()).toEqual([]);
    expect(all("SELECT rating FROM review_events")).toEqual(["good"]);
    await rate("물");
    await text("Two words done.");
    await settle();
    expect(ends()).toEqual([2]);
  });

  it("Undo waits for the end that is on its way", async () => {
    const [, last] = server.addCards(["빵", "집"]);
    const { click, open, sent } = await openRound();
    const { gate, release } = hold();
    const end = window.sona.review.endRound;
    window.sona.review.endRound = async (input) => {
      await gate;
      return end(input);
    };
    await open("빵");
    await settle();
    setDue(last!, LATER);
    await click(/^Good/);
    await text("One word done.");
    await settle();
    await click("Undo");
    await settle();
    expect(sent("review/undoRating")).toEqual([]);
    release();
    await word("빵");
    await settle();
    expect(ends()).toEqual([]);
  });

  it("while Edit card is open: the end is saved when the form closes", async () => {
    const [, last] = server.addCards(["빵", "집"]);
    const { click, open, rate } = await openRound();
    await rate("빵");
    await open("집");
    await settle();
    await click("Edit card");
    remove(last!);
    await click("Save card");
    await screen.findByRole("alert");
    expect(ends()).toEqual([]);
    await click("Cancel");
    await text("One word done.");
    await settle();
    expect(ends()).toEqual([1]);
  });

  it("an error shows nothing, and it is tried once", async () => {
    const [, last] = server.addCards(["빵", "집"]);
    const { broken, click, open, sent } = await openRound();
    broken.add("review/endRound");
    await open("빵");
    await settle();
    setDue(last!, LATER);
    await click(/^Good/);
    await text("One word done.");
    await settle();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(sent("review/endRound")).toHaveLength(1);
    await click("Undo");
    await word("빵");
  });
});

it("the server refuses wrong fields, and needs none of the new ones", async () => {
  const [bread, water] = server.addCards(["빵", "물"]);
  const known = { canonicalForm: "빵", surface: "빵", source: "manual", reviewCardId: bread };
  const end = { startedAt: 1, cardsReviewed: 1 };
  const status = async (method: string, input: unknown) => (await server.post(method, input)).statusCode;
  for (const wrong of [{ startedAt: 1 }, { ...end, endedAt: 2 }, { startedAt: 1, cardsReviewed: "1" }]) {
    expect(await status("review/markKnownWord", { ...known, sessionCompletion: wrong })).toBe(400);
    expect(await status("review/endRound", wrong)).toBe(400);
  }
  expect(await status("review/clearKnownWord", { canonicalForm: "빵", studySessionId: "" })).toBe(400);
  expect(await status("review/markKnownWord", known)).toBe(200);
  expect(await status("review/clearKnownWord", { canonicalForm: "빵", reviewCardId: bread })).toBe(200);
  const { ratingId } = await server.api("review/submitRating", { reviewCardId: water, rating: "good" });
  expect(await status("review/undoRating", { reviewCardId: water, ratingId })).toBe(200);
  expect(ends()).toEqual([]);
});
