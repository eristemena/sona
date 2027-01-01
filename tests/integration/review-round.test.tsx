// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { setupUser } from "../setup/taps.js";
import { says } from "../setup/text.js";

const WORDS = ["빵", "물", "집", "문", "책", "밥", "산", "강"];
const card = (index: number) => reviewCard(`c${index}`, WORDS[index]!, `meaning ${index}`);

afterEach(() => {
  cleanup();
  endPretendServer();
});

async function openReview(count: number, roundSize = 5) {
  const review = reviewAnswers(WORDS.slice(0, count).map((_, index) => card(index)), roundSize);
  const server = pretendServer(review.answers);
  const calls = reviewCalls();
  const user = setupUser();
  render(<ReviewScreen {...calls} />);
  if (count > 0) {
    await screen.findByRole("heading", { name: WORDS[0]! });
  }
  return { ...review, ...server, ...calls, user };
}

const word = (name: string) => screen.findByRole("heading", { name });
const place = () => screen.getByText(/^card \d+ of \d+$/).textContent;
const click = async (user: ReturnType<typeof setupUser>, name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));

describe("a round", () => {
  it("has as many cards as the setting says, and tells the server when it ends", async () => {
    const { requests, saved, user } = await openReview(7, 3);

    for (const [index, name] of ["빵", "물", "집"].entries()) {
      await word(name);
      expect(place()).toBe(`card ${index + 1} of 3`);
      await user.keyboard(" 3");
    }

    expect(await screen.findByText("Three words done.")).toBeVisible();
    expect(await screen.findByText(says("12월 25일, your 14th study day."))).toBeVisible();
    expect(saved).toHaveLength(3);
    const completions = requests
      .filter(({ method }) => method === "review/submitRating")
      .map(({ input }) => input.sessionCompletion?.cardsReviewed);
    expect(completions).toEqual([undefined, undefined, 3]);
  });

  it("is shorter when fewer cards are due", async () => {
    const { user } = await openReview(2);
    expect(place()).toBe("card 1 of 2");
    await user.keyboard(" 3");
    await word("물");
    await user.keyboard(" 3");
    expect(await screen.findByText("Two words done.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /more word/ })).toBeNull();
  });

  it("counts a card once, also when it is due again at once", async () => {
    const { giveBack, saved, user } = await openReview(3, 3);

    await user.keyboard(" ");
    giveBack(card(0));
    await user.keyboard("1");
    await word("물");
    expect(place()).toBe("card 2 of 3");
    await user.keyboard(" 3");
    await word("집");
    expect(place()).toBe("card 3 of 3");
    await user.keyboard(" 3");

    expect(await screen.findByText("Three words done.")).toBeVisible();
    expect(saved.map(({ reviewCardId }) => reviewCardId)).toEqual(["c0", "c1", "c2"]);
  });

  it("goes on when a known word leaves: the next card takes its place, or it gets shorter", async () => {
    const { user } = await openReview(3, 2);
    await click(user, "I know this word");
    await word("물");
    expect(place()).toBe("card 1 of 2");
    await click(user, "I know this word");
    await word("집");
    expect(place()).toBe("card 1 of 1");
    await user.keyboard(" 3");
    expect(await screen.findByText("One word done.")).toBeVisible();
  });

  it("Undo makes the word the next card, also when it was the last one", async () => {
    const { user } = await openReview(2);
    await click(user, "I know this word");
    await word("물");
    await click(user, "I know this word");
    expect(await screen.findByText("No words to review now.")).toBeVisible();

    await click(user, "Undo");
    await word("물");
    expect(place()).toBe("card 1 of 1");
    expect(screen.queryByText("meaning 1")).toBeNull();
  });

  it("Undo closes another answer that is open, and the word comes at once", async () => {
    const { user } = await openReview(3);
    await click(user, "I know this word");
    await word("물");
    await user.keyboard(" ");
    await click(user, "Undo");
    await word("빵");
    expect(place()).toBe("card 1 of 3");
    await user.keyboard(" 3");
    await word("물");
    expect(screen.queryByText("meaning 1")).toBeNull();
  });
});

describe("after a round", () => {
  it("5 more words starts a new round, with the number that is really there", async () => {
    const { user } = await openReview(5, 3);
    for (const name of ["빵", "물", "집"]) {
      await word(name);
      await user.keyboard(" 3");
    }

    await click(user, "2 more words");
    await word("문");
    expect(place()).toBe("card 1 of 2");
    expect(screen.queryByText(/comes back/)).toBeNull();
  });

  it("says so when the next round cannot be loaded, and can try again", async () => {
    const { answers, user } = await openReview(3, 1);
    await user.keyboard(" 3");
    await screen.findByText("One word done.");
    const good = answers["review/getQueue"]!;

    answers["review/getQueue"] = () => new TypeError("Failed to fetch");
    await click(user, "1 more word");
    expect(await screen.findByRole("alert")).toHaveTextContent("Sona cannot reach the server.");
    expect(screen.getByText("One word done.")).toBeVisible();

    answers["review/getQueue"] = good;
    await click(user, "1 more word");
    await word("물");
  });

  it("reads on, or stops", async () => {
    const { onRead, onStop, user } = await openReview(1);
    await user.keyboard(" 3");
    await click(user, "Read from sentence 7");
    expect(onRead).toHaveBeenCalledWith("l");
    await click(user, "Done for today");
    expect(onStop).toHaveBeenCalled();
  });

  it("shows the lesson when nothing is due, and adds one when there is none", async () => {
    const { onRoundOpenChange, user } = await openReview(0);
    expect(await screen.findByText("Your next words come from what you read.")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Read from sentence 7" })).toBeVisible();
    expect(onRoundOpenChange).toHaveBeenLastCalledWith(false);
    cleanup();

    const review = reviewAnswers([]);
    const today = review.answers["shell/getHomeDashboard"]!({}) as object;
    pretendServer({ ...review.answers, "shell/getHomeDashboard": () => ({ ...today, lesson: null }) });
    const calls = reviewCalls();
    render(<ReviewScreen {...calls} />);
    await click(user, "Add a lesson");
    expect(calls.onAddLesson).toHaveBeenCalled();
  });
});

describe("Stop for now", () => {
  it("leaves at once, and keeps the ratings", async () => {
    const { onStop, saved, user } = await openReview(3);
    await user.keyboard(" 3");
    await word("물");
    await click(user, "Stop for now");
    expect(onStop).toHaveBeenCalled();
    expect(saved).toHaveLength(1);
  });

  it("asks first when a card has new text", async () => {
    const { onStop, user } = await openReview(3);
    await user.keyboard(" ");
    await click(user, "Edit card");
    await user.type(screen.getByLabelText("Meaning"), " more");
    await click(user, "Stop for now");
    expect(await screen.findByRole("dialog", { name: "Leave without saving?" })).toBeVisible();
    expect(onStop).not.toHaveBeenCalled();

    await click(user, "Keep editing");
    expect(screen.getByLabelText("Meaning")).toHaveValue("meaning 0 more");
    await click(user, "Stop for now");
    await click(user, "Discard changes");
    expect(onStop).toHaveBeenCalled();
  });
});
