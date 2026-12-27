import { act, fireEvent, screen, within } from "@testing-library/react";

import { checkBreakdown } from "../../packages/domain/src/content/breakdown-checks.js";
import type { Breakdown, BreakdownAnswer } from "../../packages/domain/src/content/breakdown.js";
import type { BreakdownCase } from "./breakdowns";
import { openLesson } from "./lesson";

export const BREAK = /^Break it down/;
export const HIDE = /^Hide/;
export const AGAIN = /^Try again/;
export const MEANING = "Meaning of this line";
export const NEXT_LINE = "눈이 와요.";

/** As the server saves it. */
export function breakdownOf({ answer, ...line }: BreakdownCase): Breakdown {
  const result = checkBreakdown(line, answer);
  if (!("breakdown" in result)) {
    throw new Error("The answer of this test does not pass the checks.");
  }
  return result.breakdown;
}

export const answerOf = (one: BreakdownCase): BreakdownAnswer => ({
  kind: "breakdown",
  korean: one.korean,
  meaning: one.meaning,
  breakdown: breakdownOf(one),
});

export const note = () => screen.queryByRole("complementary", { name: MEANING });
export const table = () => within(note()!).queryByRole("table");
export const mainButton = () =>
  within(note()!).getByRole("button", { name: /^(Break it down|Hide|Try again|Writing\.\.\.)/ });
export const key = (init: KeyboardEventInit | string, target: Element = document.body) =>
  act(async () => void fireEvent.keyDown(target, typeof init === "string" ? { key: init } : init));

type LessonOptions = Parameters<typeof openLesson>[0];

/** A lesson with this line and another one. The meaning is there, the breakdown only when `isSaved`. */
export async function openCase(one: BreakdownCase, { isSaved = false, ...options }: { isSaved?: boolean } & LessonOptions = {}) {
  const page = await openLesson({
    sentences: [one.korean, NEXT_LINE],
    english: [one.meaning, "Salju turun."],
    language: one.language,
    breakdowns: isSaved ? [breakdownOf(one)] : [],
    ...options,
  });
  const asks: Array<{ again: boolean; blockId: string; finish: (answer: BreakdownAnswer) => void; stop: (error: Error) => void }> = [];
  page.reading.ensureBreakdown.mockImplementation(
    (blockId, _language, again) =>
      new Promise((resolve, reject) => void asks.push({ again, blockId, finish: resolve, stop: reject })),
  );
  return {
    ...page,
    asks,
    finish: (answer = answerOf(one), place = asks.length - 1) => act(async () => asks[place]!.finish(answer)),
    stop: (error: Error, place = asks.length - 1) => act(async () => asks[place]!.stop(error)),
    tap: (name: string | RegExp) => page.user.click(screen.getByRole("button", { name })),
    /** Opens the meaning, and the saved breakdown with it. */
    async openAll() {
      await page.press(MEANING);
      await page.user.click(screen.getByRole("button", { name: BREAK }));
    },
  };
}
