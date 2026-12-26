// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";
import { pretendLesson, reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const MAKE = "Make a lesson from these words";
const word = (id: string) => ({ reviewCardId: id, word: id, meaning: null, lastRating: "good" });

/** One card is reviewed, and one more is due when `more` is true. */
async function endRound({ lesson, more = true, words = 3 }: { lesson: unknown; more?: boolean; words?: number | Error }) {
  const cards = [reviewCard("c1", "빵", "bread"), ...(more ? [reviewCard("c2", "물", "water")] : [])];
  const { answers } = reviewAnswers(cards, 1);
  const dashboard = answers["shell/getHomeDashboard"]!;
  answers["shell/getHomeDashboard"] = () => ({ ...(dashboard(undefined) as object), lesson });
  answers["content/getCardWords"] = () =>
    words instanceof Error ? words : { words: Array.from({ length: words }, (_, index) => word(`w${index}`)), nextRoundSize: 1 };
  const server = pretendServer(answers);
  const calls = reviewCalls();
  const user = userEvent.setup();
  render(<ReviewScreen {...calls} />);
  await screen.findByRole("heading", { name: "빵" });
  await user.keyboard(" 3");
  await screen.findByText("One word done.");
  await screen.findByText(/your 14th study day/);
  // The two answers of the server.
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { ...calls, ...server, user };
}

/** The buttons in their order. The filled one has a star. */
const buttons = () =>
  screen.getAllByRole("button").map((button) => `${button.className.includes("bg-(--btn)") ? "*" : ""}${button.textContent}`).filter((name) => name !== "Undo");

describe("the end of a round", () => {
  it("with a lesson to go on with, that one stays the main button", async () => {
    const { onMakeLesson, user } = await endRound({ lesson: pretendLesson });
    expect(buttons()).toEqual([MAKE, "*Read from sentence 7", "1 more word", "Done for today"]);
    expect(screen.getByText("Stop here, or go on with your lesson.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: MAKE }));
    expect(onMakeLesson).toHaveBeenCalledTimes(1);
  });

  it("with a finished lesson, the new button is the main one", async () => {
    await endRound({ lesson: { ...pretendLesson, isFinished: true } });
    expect(buttons()).toEqual([`*${MAKE}`, "Read again", "1 more word", "Done for today"]);
  });

  it("without a lesson, the new button is the main one", async () => {
    await endRound({ lesson: null });
    expect(buttons()).toEqual([`*${MAKE}`, "1 more word", "Done for today"]);
    expect(screen.getByText("Stop here, or review some more.")).toBeVisible();
  });

  it("without a lesson and more words, only Done for today is on the right", async () => {
    await endRound({ lesson: null, more: false });
    expect(buttons()).toEqual([`*${MAKE}`, "Done for today"]);
    expect(screen.queryByText(/^Stop here/)).toBeNull();
  });

  it("with fewer than 3 reviewed words, or no answer, it is as before", async () => {
    await endRound({ lesson: null, words: 2 });
    expect(buttons()).toEqual(["*1 more word", "Done for today"]);
    cleanup();
    endPretendServer();
    await endRound({ lesson: { ...pretendLesson, isFinished: true }, words: new Error("offline") });
    expect(buttons()).toEqual(["*Read again", "1 more word", "Done for today"]);
  });
});
