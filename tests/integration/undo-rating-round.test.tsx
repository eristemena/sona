// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { pretendWindow } from "../setup/library.js";
import { createMeanings, hold, type Meanings } from "../setup/meanings.js";
import { endPretendServer, loginEnded, pretendServer, Refusal } from "../setup/pretend-server.js";
import { closePages, openPages } from "../setup/real-pages.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { setupUser } from "../setup/taps.js";
import { says } from "../setup/text.js";

const WORDS = ["빵", "물", "집", "문", "책", "밥", "산"];
const BACK = (word: string) => says(`${word} comes back in 3 days.`);

afterEach(() => {
  cleanup();
  endPretendServer();
});

async function openReview(count: number, roundSize = 5, { isPhone = false } = {}) {
  const cards = WORDS.slice(0, count).map((word, index) => reviewCard(`c${index}`, word, `meaning ${index}`));
  const review = reviewAnswers(cards, roundSize);
  const server = pretendServer(review.answers);
  pretendWindow({ isPhone });
  const calls = reviewCalls();
  const user = setupUser();
  render(<ReviewScreen {...calls} />);
  await word("빵");
  const click = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));
  return { ...review, ...server, ...calls, user, click };
}

const word = (name: string) => screen.findByRole("heading", { name });
const place = () => screen.getByText(/^card \d+ of \d+$/).textContent;
const undoButton = () => screen.getByRole("button", { name: "Undo" });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)));

describe("Undo in a round", () => {
  it("brings the card back, closed, with the number of before", async () => {
    const { click, saved, undone, user } = await openReview(7);
    await user.keyboard(" 2");
    await word("물");
    expect(screen.getByText(BACK("빵"))).toBeVisible();
    expect(place()).toBe("card 2 of 5");

    await click("Undo");
    await word("빵");
    expect(undone).toEqual([{ reviewCardId: "c0", ratingId: "rating-1" }]);
    expect(place()).toBe("card 1 of 5");
    expect(screen.queryByText("meaning 0")).toBeNull();
    expect(screen.queryByText(/comes back/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Show the meaning/ })).toHaveFocus();

    await user.keyboard(" 3");
    await word("물");
    expect(saved).toEqual([
      { reviewCardId: "c0", rating: "hard" },
      { reviewCardId: "c0", rating: "good" },
    ]);
  });

  it("closes an open answer of the next card, which comes after it", async () => {
    const { click, user } = await openReview(3);
    await user.keyboard(" 3");
    await word("물");
    await user.keyboard(" ");
    expect(screen.getByText("meaning 1")).toBeVisible();

    await click("Undo");
    await word("빵");
    expect(screen.queryByText("meaning 0")).toBeNull();
    await user.keyboard(" 3");
    await word("물");
    expect(screen.queryByText("meaning 1")).toBeNull();
    expect(place()).toBe("card 2 of 3");
  });

  it("has the card once after Again, also when it is due already", async () => {
    const { click, giveBack, saved, user } = await openReview(3, 3);
    await user.keyboard(" ");
    giveBack(reviewCard("c0", "빵", "meaning 0"));
    await user.keyboard("1");
    await word("물");
    await settle();

    await click("Undo");
    await word("빵");
    for (const name of ["빵", "물", "집"]) {
      await word(name);
      await user.keyboard(" 3");
    }
    await screen.findByText("Three words done.");
    expect(saved.map(({ reviewCardId }) => reviewCardId)).toEqual(["c0", "c0", "c1", "c2"]);
  });

  it("belongs only to the last rated card", async () => {
    const { click, undone, user } = await openReview(4);
    await user.keyboard(" 3");
    await word("물");
    await user.keyboard(" 3");
    await word("집");
    expect(screen.queryByText(BACK("빵"))).toBeNull();
    await click("Undo");
    await word("물");
    expect(undone.map(({ reviewCardId }) => reviewCardId)).toEqual(["c1"]);
    expect(place()).toBe("card 2 of 4");
  });

  it("stays when the next card is edited, and is disabled while the form is open", async () => {
    const { click, user } = await openReview(3);
    await user.keyboard(" 3");
    await word("물");
    await user.keyboard(" ");
    await click("Edit card");
    expect(undoButton()).toBeDisabled();
    await user.type(screen.getByLabelText("Meaning"), "!");
    await click("Save card");
    expect(await screen.findByText("meaning 1!")).toBeVisible();
    expect(screen.getByText(BACK("빵"))).toBeVisible();
    await click("Undo");
    await word("빵");
  });

  it("shows the text that the card has now", async () => {
    const { answers, click, user } = await openReview(2);
    await user.keyboard(" 3");
    await word("물");
    answers["review/updateCardDetails"]!({ reviewCardId: "c0", meaning: "old" });
    const queue = answers["review/getQueue"]!;
    answers["review/getQueue"] = (input) => {
      const list = queue(input) as { cards: Array<ReturnType<typeof reviewCard>> };
      return { ...list, cards: list.cards.map((card) => (card.front.id === "c0" ? reviewCard("c0", "빵", "new text") : card)) };
    };
    await click("Undo");
    await word("빵");
    await settle();
    await user.keyboard(" ");
    expect(screen.getByText("new text")).toBeVisible();
  });
});

describe("while Undo works", () => {
  async function openSlowUndo(count: number, roundSize = 5) {
    const review = await openReview(count, roundSize);
    const { gate, release } = hold();
    const undo = review.answers["review/undoRating"]!;
    review.answers["review/undoRating"] = async (input) => {
      await gate;
      return undo(input);
    };
    return { ...review, release };
  }
  const asked = (requests: Array<{ method: string }>, method: string) => requests.filter((one) => one.method === method).length;

  it("the line and the button stay as they are, and a second tap does nothing", async () => {
    const { click, release, requests, user } = await openSlowUndo(3);
    await user.keyboard(" 3");
    await word("물");
    await click("Undo");
    await click("Undo");
    expect(screen.getByText(BACK("빵"))).toBeVisible();
    expect(undoButton()).toBeEnabled();
    expect(screen.getByRole("button", { name: "I know this word" })).toBeVisible();
    release();
    await word("빵");
    expect(asked(requests, "review/undoRating")).toBe(1);
  });

  it("no rating goes out, and an answer that was opened closes again", async () => {
    const { click, release, saved, user } = await openSlowUndo(3);
    await user.keyboard(" 3");
    await word("물");
    await click("Undo");
    await user.keyboard(" ");
    fireEvent.keyDown(document.body, { key: "3" });
    release();
    await word("빵");
    expect(screen.queryByText("meaning 0")).toBeNull();
    expect(saved).toHaveLength(1);
  });

  it("'5 more words' does nothing at the end of a round", async () => {
    const { click, release, user } = await openSlowUndo(3, 1);
    await user.keyboard(" 3");
    await screen.findByText("One word done.");
    await click("Undo");
    await click("1 more word");
    await settle();
    expect(screen.getByText("One word done.")).toBeVisible();
    release();
    await word("빵");
    expect(place()).toBe("card 1 of 1");
  });
});

describe("the last card of a round", () => {
  it("opens the round again, and the end is saved with the new rating", async () => {
    const { click, onRoundOpenChange, requests, user } = await openReview(4, 2);
    await user.keyboard(" 3");
    await word("물");
    await user.keyboard(" 1");
    await screen.findByText("Two words done.");
    expect(onRoundOpenChange).toHaveBeenLastCalledWith(false);

    await click("Undo");
    await word("물");
    expect(place()).toBe("card 2 of 2");
    expect(onRoundOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("button", { name: /^Show the meaning/ })).toHaveFocus();
    await user.keyboard(" 3");
    expect(await screen.findByText("Two words done.")).toBeVisible();

    const ends = requests.filter(({ method }) => method === "review/submitRating").map(({ input }) => input.sessionCompletion);
    expect(ends).toEqual([undefined, { startedAt: expect.any(Number), cardsReviewed: 2 }, ends[1]]);
  });

  it("is gone after '5 more words'", async () => {
    const { click, user } = await openReview(3, 1);
    await user.keyboard(" 3");
    await screen.findByText("One word done.");
    expect(undoButton()).toBeVisible();
    await click("1 more word");
    await word("물");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  /** All buttons and the line, in the order of the page. */
  const order = () =>
    [...document.querySelectorAll("h1, button, [role=status]")].map((element) =>
      element.matches("h1") ? "title" : element.matches("button") ? element.textContent : "line",
    );

  it("on a phone the line is the first thing after the title, on a computer the last. It is there once", async () => {
    const phone = await openReview(1, 1, { isPhone: true });
    await phone.user.keyboard(" 3");
    await screen.findByText("One word done.");
    expect(order().slice(0, 3)).toEqual(["title", "line", "Undo"]);
    expect(screen.getAllByText(BACK("빵"))).toHaveLength(1);
    cleanup();
    endPretendServer();

    const computer = await openReview(1, 1);
    await computer.user.keyboard(" 3");
    await screen.findByText("One word done.");
    expect(order().slice(-2)).toEqual(["line", "Undo"]);
    expect(screen.getAllByText(BACK("빵"))).toHaveLength(1);
  });

  it("on a phone it stands also on 'No words to review now.'", async () => {
    const { click } = await openReview(1, 1, { isPhone: true });
    await click("I know this word");
    await screen.findByText("No words to review now.");
    expect(order().slice(0, 3)).toEqual(["title", "line", "Undo"]);
    await click("Undo");
    await word("빵");
  });
});

describe("a rating and a known word", () => {
  it("only the last one has an Undo", async () => {
    const { click, requests, undone, user } = await openReview(4);
    await user.keyboard(" 3");
    await word("물");
    await click("I know this word");
    await word("집");
    expect(screen.getByText(says("You know 물. It does not come back."))).toBeVisible();
    expect(screen.queryByText(BACK("빵"))).toBeNull();
    await click("Undo");
    await word("물");
    expect(undone).toEqual([]);
    expect(requests.filter(({ method }) => method === "review/clearKnownWord")).toHaveLength(1);
    expect(screen.queryByText(/comes back/)).toBeNull();

    await user.keyboard(" 3");
    await word("집");
    await click("Undo");
    await word("물");
    expect(undone.map(({ reviewCardId }) => reviewCardId)).toEqual(["c1"]);
  });
});

describe("Undo that does not work", () => {
  const failed = async (answer: () => unknown, count = 3, roundSize = 5) => {
    const review = await openReview(count, roundSize);
    const good = review.answers["review/undoRating"]!;
    await review.user.keyboard(" 3");
    await screen.findByText(BACK("빵"));
    review.answers["review/undoRating"] = answer;
    await review.click("Undo");
    return { ...review, good, alert: await screen.findByRole("alert") };
  };

  it.each([
    ["the server has a problem", () => new Refusal(500, "Something went wrong in Sona."), "Undo did not work."],
    ["the server does not know it", () => new Refusal(404, "This address does not exist in Sona."), "Undo did not work."],
    ["the server cannot be reached", () => new TypeError("Failed to fetch"), "Sona cannot reach the server. Check that it is running."],
  ])("%s: the button stays, and it can be tried again", async (_name, answer, text) => {
    const { alert, answers, click, good } = await failed(answer);
    expect(within(alert).getByText(text)).toBeVisible();
    expect(within(alert).getByText("Try again.")).toBeVisible();
    expect(screen.queryByText(BACK("빵"))).toBeNull();
    expect(await word("물")).toBeVisible();
    expect(place()).toBe("card 2 of 3");

    const { gate, release } = hold();
    answers["review/undoRating"] = async (input) => {
      await gate;
      return good(input);
    };
    await click("Undo");
    // Nothing jumps until the answer is there.
    expect(screen.getByRole("alert")).toHaveTextContent(text);
    release();
    await word("빵");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a second failure is read again", async () => {
    const { alert, click } = await failed(() => new Refusal(500, "x"));
    await click("Undo");
    await waitFor(() => expect(screen.getByRole("alert")).not.toBe(alert));
  });

  it.each(["This card was reviewed again.", "This card is not there any more.", "You know this word."])(
    "refused: '%s' without a button, in a round and at its end",
    async (reason) => {
      for (const roundSize of [5, 1]) {
        const { alert, requests } = await failed(() => new Refusal(409, reason), 3, roundSize);
        expect(alert).toHaveTextContent(new RegExp(`^${reason.replace(".", "\\.")}$`));
        expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
        await settle();
        if (roundSize === 5) {
          expect(place()).toBe("card 2 of 3");
          expect(await word("물")).toBeVisible();
        } else {
          expect(screen.getByText("One word done.")).toBeVisible();
        }
        expect(requests.filter(({ method }) => method === "review/getQueue")).toHaveLength(3);
        cleanup();
        endPretendServer();
      }
    },
  );

  it("a rating that fails does not take the Undo of the card before", async () => {
    const { answers, click, user } = await openReview(3);
    await user.keyboard(" 3");
    await word("물");
    const good = answers["review/submitRating"]!;
    answers["review/submitRating"] = () => new Refusal(500, "x");
    await user.keyboard(" 3");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your rating was not saved.");
    answers["review/submitRating"] = good;
    await click("Edit card");
    await click("Save card");
    expect(await screen.findByText(BACK("빵"))).toBeVisible();
    await click("Undo");
    await word("빵");
  });

  it("the login ended: the login page opens, and nothing is lost", async () => {
    const { answers, click, openedPages, user } = await openReview(3);
    await user.keyboard(" 3");
    await word("물");
    answers["review/undoRating"] = () => loginEnded;
    await click("Undo");
    await waitFor(() => expect(openedPages).toHaveLength(1));
  });
});

describe("a server from before", () => {
  it("gives no id for a rating, so there is no Undo", async () => {
    const { answers, click, user } = await openReview(3);
    answers["review/submitRating"] = () => ({ scheduledDays: 3 });
    await user.keyboard(" 3");
    await word("물");
    expect(screen.getByText(BACK("빵"))).toBeVisible();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    await click("I know this word");
    await click("Undo");
    await word("물");
  });
});

describe("the whole app with the real server", () => {
  let server: Meanings;
  beforeEach(async () => {
    server = await createMeanings();
  });
  afterEach(async () => {
    closePages();
    await server.close();
  });
  const ratings = () => server.database.prepare("SELECT rating FROM review_events ORDER BY rowid").pluck().all();
  const rounds = () => server.database.prepare("SELECT cards_reviewed FROM study_sessions").pluck().all();

  it.each([true, false])("a wrong rating in the round and on its last card (phone: %s)", async (isPhone) => {
    server.addCards(["빵", "물", "집"]);
    const { user } = await openPages(server, "/review", { isPhone });
    const click = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));
    const rate = async (name: string, rating: RegExp) => {
      await word(name);
      await click(/^Show the meaning/);
      await click(rating);
    };

    await rate("빵", /^Again/);
    await word("물");
    await click("Undo");
    await word("빵");
    expect(ratings()).toEqual([]);
    expect(server.database.prepare("SELECT COUNT(*) FROM study_days").pluck().get()).toBe(0);

    await rate("빵", /^Good/);
    await rate("물", /^Good/);
    await rate("집", /^Easy/);
    await screen.findByText("Three words done.");
    expect(rounds()).toEqual([3]);

    await click("Undo");
    await word("집");
    expect(place()).toBe("card 3 of 3");
    expect(rounds()).toEqual([]);
    await rate("집", /^Hard/);
    await screen.findByText("Three words done.");
    expect(ratings()).toEqual(["good", "good", "hard"]);
    expect(rounds()).toEqual([3]);
    expect(await screen.findByText(/your 1st study day/)).toBeVisible();
  });

  it("the card was rated on another device", async () => {
    const [bread] = server.addCards(["빵", "물"]);
    const { user } = await openPages(server, "/review");
    const click = async (name: string | RegExp) => user.click(await screen.findByRole("button", { name }));
    await word("빵");
    await click(/^Show the meaning/);
    await click(/^Again/);
    await word("물");
    await server.api("review/submitRating", { reviewCardId: bread, rating: "easy" });
    await click("Undo");
    expect(await screen.findByRole("alert")).toHaveTextContent("This card was reviewed again.");
    expect(ratings()).toEqual(["again", "easy"]);
  });

  it("the server refuses a request with the numbers of the card", async () => {
    const [bread] = server.addCards(["빵"]);
    const { ratingId } = await server.api("review/submitRating", { reviewCardId: bread, rating: "good" });
    const wrong = [{ reviewCardId: bread }, { ratingId }, { reviewCardId: bread, ratingId, dueAt: 1 }, { reviewCardId: bread, ratingId: "" }];
    for (const input of wrong) {
      expect((await server.post("review/undoRating", input)).statusCode).toBe(400);
    }
    expect((await server.post("review/undoRating", { reviewCardId: bread, ratingId: "other" })).statusCode).toBe(409);
    expect(await server.api("review/undoRating", { reviewCardId: bread, ratingId })).toMatchObject({ reviewCardId: bread });
  });
});

describe("a double tap", () => {
  beforeEach(() => void vi.spyOn(performance, "now"));
  const tap = (name: string | RegExp, clientX: number, clientY: number) =>
    fireEvent.click(screen.getAllByRole("button", { name })[0]!, { detail: 1, clientX, clientY });

  it("on 'Undo' presses nothing on the card that comes back", async () => {
    await openReview(1, 1, { isPhone: true });
    tap(/^Show the meaning/, 200, 780);
    vi.mocked(performance.now).mockReturnValue(1e9);
    tap(/^Good/, 200, 780);
    await screen.findByText("One word done.");
    tap("Undo", 200, 780);
    await settle();
    expect(screen.getByText("One word done.")).toBeVisible();

    vi.mocked(performance.now).mockReturnValue(2e9);
    tap("Undo", 350, 240);
    await word("빵");
    tap(/^Show the meaning/, 350, 240);
    expect(screen.queryByText("meaning 0")).toBeNull();
    vi.mocked(performance.now).mockReturnValue(3e9);
    tap(/^Show the meaning/, 350, 240);
    expect(screen.getByText("meaning 0")).toBeVisible();
  });
});
