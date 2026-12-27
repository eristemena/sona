// @vitest-environment jsdom

import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { key, mainButton, MEANING, note, openCase, table } from "../setup/breakdown-page";
import { GOOD_BREAKDOWNS } from "../setup/breakdowns";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const LINE = GOOD_BREAKDOWNS.dinner;
const wordNote = () => screen.queryByRole("complementary", { name: "Word note" });

describe("the key B", () => {
  it("without a note, or with a word note, opens the meaning and the breakdown", async () => {
    const page = await openCase(LINE, { isSaved: true });
    expect(wordNote()).toHaveTextContent("Press B to break the line down.");
    await key("b");
    expect(note()).toHaveTextContent(LINE.meaning);
    expect(table()).not.toBeNull();
    await key("e");
    await page.press("저녁");
    await waitFor(() => expect(wordNote()).toHaveTextContent("meaning of 저녁"));
    await key("b");
    expect(table()).not.toBeNull();
    expect(page.reading.ensureBreakdown).not.toHaveBeenCalled();
  });

  it("with the meaning open, opens the breakdown, and then closes only the breakdown", async () => {
    await openCase(LINE, { isSaved: true });
    await key("e");
    await key("b");
    expect(table()).not.toBeNull();
    await key("b");
    expect(table()).toBeNull();
    expect(note()).toHaveTextContent(LINE.meaning);
  });

  it("does nothing while Claude writes, and tries again after a failure", async () => {
    const page = await openCase(LINE);
    await key("b");
    await key("b");
    expect(mainButton()).toHaveTextContent("Writing...");
    expect(page.asks).toHaveLength(1);
    await page.stop(new Error("x"));
    expect(mainButton()).toHaveTextContent("Try again");
    await key("b");
    expect(mainButton()).toHaveTextContent("Writing...");
    expect(page.asks).toHaveLength(2);
  });

  it("opens only the meaning when there is nothing to break down, or too much", async () => {
    const long = Array.from({ length: 31 }, (_, index) => `낱말${index}`).join(" ");
    for (const [one, options] of [
      [LINE, { breakdowns: ["nothing" as const] }],
      [{ ...LINE, korean: long }, {}],
    ] as const) {
      const page = await openCase(one, { ...options, breakdowns: [...("breakdowns" in options ? options.breakdowns : [])] });
      await key("b");
      expect(note()).toHaveTextContent(LINE.meaning);
      const before = note()!.innerHTML;
      await key("b");
      expect(note()!.innerHTML).toBe(before);
      expect(page.reading.ensureBreakdown).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it("works on a Korean keyboard, and not in a text field, in a question, when it is held, or with Cmd", async () => {
    await openCase(LINE, { isSaved: true });
    for (const init of [{ key: "b" }, { key: "B" }, { key: "ㅠ" }, { key: "Process", code: "KeyB" }]) {
      await key(init);
      expect(table()).not.toBeNull();
      await key(init);
      expect(table()).toBeNull();
      await key("Escape");
    }
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }]) {
      await key({ key: "b", ...init });
    }
    const field = document.body.appendChild(document.createElement("input"));
    await key("b", field);
    field.remove();
    const question = document.body.appendChild(document.createElement("div"));
    question.setAttribute("role", "alertdialog");
    await key("b");
    question.remove();
    expect(note()).toBeNull();
  });

  it.each(["e", "Escape"])("%s closes all of it", async (name) => {
    await openCase(LINE, { isSaved: true });
    await key("b");
    await key(name);
    expect(note()).toBeNull();
    await key("e");
    expect(note()).not.toBeNull();
    expect(table()).toBeNull();
  });

  it("the focus stays where it is", async () => {
    const page = await openCase(LINE, { isSaved: true });
    await page.press(MEANING);
    mainButton().focus();
    await key("b", mainButton());
    expect(mainButton()).toHaveFocus();
    await key("b", mainButton());
    expect(mainButton()).toHaveFocus();
  });
});

describe("the key B without a saved meaning", () => {
  async function openBoth() {
    const page = await openCase(LINE, { english: [] });
    let finish!: () => void;
    let stop!: (error: Error) => void;
    page.reading.ensureLineText.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          finish = () => resolve([{ blockId: "s1", korean: LINE.korean, text: LINE.meaning }]);
          stop = reject;
        }),
    );
    return {
      ...page,
      finishMeaning: () => act(async () => finish()),
      stopMeaning: (error: Error) => act(async () => stop(error)),
    };
  }

  it("has two waits, and the meaning can be read in the second one", async () => {
    const page = await openBoth();
    await key("b");
    expect(await screen.findByText("Claude writes the meaning of each line.", {}, { timeout: 2000 })).toBeVisible();
    expect(note()).toHaveTextContent("After that, it breaks down this line.");
    expect(page.asks).toHaveLength(0);

    await page.finishMeaning();
    expect(note()).toHaveTextContent(LINE.meaning);
    expect(mainButton()).toHaveTextContent("Writing...");
    expect(page.asks).toHaveLength(1);
    await page.finish();
    expect(table()).not.toBeNull();
  });

  it("asks for no breakdown when the first wait fails, and Try again does both", async () => {
    const page = await openBoth();
    await key("b");
    await page.stopMeaning(new Error("x"));
    expect(within(note()!).getByRole("alert")).toHaveTextContent("The meaning could not be made.");
    expect(page.asks).toHaveLength(0);
    await page.tap("Try again");
    expect(page.reading.ensureLineText).toHaveBeenCalledTimes(2);
    await page.finishMeaning();
    expect(page.asks).toHaveLength(1);
  });

  it("with the meaning on its way after E, adds the breakdown", async () => {
    const page = await openBoth();
    await key("e");
    expect(await screen.findByText("This takes some seconds, only the first time.", {}, { timeout: 2000 })).toBeVisible();
    await key("b");
    expect(note()).toHaveTextContent("After that, it breaks down this line.");
    await page.finishMeaning();
    expect(page.asks).toHaveLength(1);
  });

  it("asks for no breakdown when the learner goes on in between", async () => {
    const page = await openBoth();
    await key("b");
    await page.press("Next sentence");
    await page.finishMeaning();
    expect(page.asks).toHaveLength(0);
    await page.press("Previous sentence");
    await page.press(MEANING);
    expect(note()).toHaveTextContent(LINE.meaning);
    expect(page.asks).toHaveLength(0);
  });
});
