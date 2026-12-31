// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { LessonEditor } from "../../apps/renderer/components/library/lesson-editor.js";
import { HomeDashboardScreen } from "../../apps/renderer/components/review/home-dashboard-screen.js";
import { ReadButton } from "../../apps/renderer/components/review/lesson-place.js";
import { chooseEditView } from "../setup/edit-view.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";
import { pretendLesson, reviewAnswers, reviewCard } from "../setup/review-cards.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

/** Each text of FR-025, for a song and for another lesson. */
const KINDS = [
  { isSong: true, one: "line", many: "lines", write: "Write a line" },
  { isSong: false, one: "sentence", many: "sentences", write: "Write a Korean sentence" },
];
const click = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("button", { name }));

describe.each(KINDS)("the word $one", ({ isSong, many, one, write }) => {
  const other = isSong ? /sentence/i : /\bline/i;
  const Name = one[0]!.toUpperCase() + one.slice(1);
  /** All that stands on the page or that a screen reader hears. */
  const allTexts = () =>
    [
      document.body.textContent,
      ...[...document.querySelectorAll("[aria-label], [placeholder]")].flatMap((element) => [
        element.getAttribute("aria-label"),
        element.getAttribute("placeholder"),
      ]),
    ].join(" | ");

  it.each(["text", "list"] as const)("in Edit lesson, %s", async (view) => {
    chooseEditView(view);
    pretendServer({
      "content/getContentBlocks": () =>
        ["첫 줄", "둘째 줄", "셋째 줄"].map((korean, index) => ({ id: `s${index}`, korean, sentenceOrdinal: index + 1 })),
    });
    const user = userEvent.setup();
    render(
      <LessonEditor
        lesson={libraryLesson("a", "Rain in my shoes", { isSong })}
        onBackToLibrary={vi.fn()}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    if (view === "text") {
      expect(await screen.findByText(`3 ${many}.`)).toBeVisible();
      expect(allTexts()).toContain(isSong ? "Each line stays one line." : "Each line is one sentence.");
      const field = screen.getByRole("textbox", { name: "Text of the lesson" });
      await user.type(field, "!");
      expect(screen.getByText(new RegExp(`^1 ${one} changed\\.`))).toBeVisible();
      await user.clear(field);
      expect(screen.getByText(`Add at least one ${one}. Then you can save.`)).toBeVisible();
      return;
    }
    expect(await screen.findByText(`3 ${many}.`)).toBeVisible();
    expect(screen.getByRole("textbox", { name: `${Name} 3` })).toHaveAttribute("placeholder", write);
    expect(screen.getByRole("button", { name: `Add a ${one} after ${one} 3` })).toHaveTextContent(`Add a ${one} here`);

    await user.type(screen.getByRole("textbox", { name: `${Name} 1` }), "!");
    expect(screen.getByText(new RegExp(`^1 ${one} changed\\.`))).toBeVisible();
    expect(screen.getByRole("button", { name: `Add a ${one} at the start` })).toBeVisible();
    await click(user, `Add a ${one} after ${one} 1`);
    await user.keyboard("새");
    expect(screen.getByText(new RegExp(`^1 ${one} changed, 1 new\\.`))).toBeVisible();
    expect(allTexts()).not.toMatch(other);

    for (const _line of [1, 2, 3]) {
      await click(user, `Delete ${one} 1`);
    }
    expect(screen.getByText(new RegExp(`^2 ${many} deleted\\.`))).toBeVisible();
    expect(screen.getByText(`1 ${one}.`)).toBeVisible();
    await click(user, `Delete ${one} 1`);
    expect(screen.getByText(`Add at least one ${one}. Then you can save.`)).toBeVisible();
    await click(user, `Add a ${one} at the start`);
    expect(allTexts()).not.toMatch(other);
  });

  it("in Edit lesson that could not load", async () => {
    pretendServer({ "content/getContentBlocks": () => new Refusal(500, "x") });
    render(
      <LessonEditor lesson={libraryLesson("a", "Rain", { isSong })} onBackToLibrary={vi.fn()} onClose={vi.fn()} onSave={vi.fn()} />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(`The ${many} could not be loaded.`);
  });

  it.each([
    [38, `The lesson and its 38 ${many} go away.`],
    [1, `The lesson and its ${one} go away.`],
  ])("in the Library, and in the question before Delete: %i", async (blockCount, question) => {
    libraryServer([libraryLesson("a", "Rain in my shoes", { blockCount, isSong })]);
    pretendWindow({ isPhone: false });
    const user = userEvent.setup();
    openAddress("/library");
    render(<ContentLibraryScreen />);
    expect(await screen.findByText(`${blockCount} ${blockCount === 1 ? one : many}`)).toBeVisible();
    await click(user, "More options for Rain in my shoes");
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText(new RegExp(`^${question}`))).toBeVisible();
  });

  it("on Today, next to a card and in the main button", async () => {
    const lesson = { ...pretendLesson, isSong };
    const { answers } = reviewAnswers([reviewCard("c1", "빵", "bread")]);
    pretendServer({ ...answers, "shell/getHomeDashboard": () => ({ ...(answers["shell/getHomeDashboard"]!({}) as object), lesson }) });
    pretendWindow({ isPhone: false });
    render(<HomeDashboardScreen {...({} as any)} />);
    expect(await screen.findByText(`${one} 7 of 30`)).toBeVisible();
    cleanup();

    render(<ReadButton lesson={lesson} />);
    expect(screen.getByRole("button", { name: `Read from ${one} 7` })).toBeVisible();
  });
});
