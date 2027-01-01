// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { splitKoreanArticleSentences } from "../../packages/domain/src/content/sentence-splitter.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const LIMIT = "You reached the limit for new AI and audio requests. Try again in 12 minutes.";

async function openPage(change: Record<string, (input: any) => unknown> = {}, isPhone = false) {
  const added = () => ({ ok: true, item: libraryLesson("added", "A new lesson"), blocks: [] });
  const server = libraryServer([libraryLesson("market", "Weekend at the market")], {
    "content/generatePracticeSentences": added,
    "content/createArticleFromPaste": added,
    "content/createArticleFromUrl": added,
    "content/importSrt": added,
    ...change,
  });
  pretendWindow({ isPhone });
  const user = userEvent.setup();
  openAddress("/library/add");
  render(<ContentLibraryScreen />);
  await screen.findByRole("heading", { name: "Add a lesson" });
  return { ...server, user, choose: (way: RegExp) => user.click(screen.getByRole("button", { name: way })) };
}

const file = (name: string, content: string) => Object.assign(new File([content], name), { text: async () => content });
const isReading = () => screen.findByRole("region", { name: "Reading view" });
const topic = () => screen.getByRole("textbox", { name: "What should it be about?" });

describe("the page", () => {
  it("is a full page with six ways, and only the fields of the chosen one", async () => {
    const { choose } = await openPage();
    expect(document.title).toBe("Add a lesson - Sona");
    expect(screen.queryByRole("dialog")).toBeNull();

    const ways = within(screen.getByRole("group", { name: "Ways to add a lesson" })).getAllByRole("button");
    expect(ways.map(({ textContent }) => textContent)).toEqual([
      "Make practice sentencesYou choose a topic",
      "From your cardsThe words you reviewed last",
      "Paste Korean textAn article or a post",
      "Paste a songEach line stays one line",
      "From a web pageGive the address of an article",
      "Subtitle fileA Korean .srt from a drama",
    ]);
    expect(ways[0]).toHaveAttribute("aria-pressed", "true");
    expect(topic()).toBeVisible();
    expect(screen.getByRole("button", { name: "Make 10 sentences" })).toBeDisabled();

    await choose(/^Paste Korean text/);
    expect(screen.queryByRole("textbox", { name: "What should it be about?" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Korean text" })).toBeVisible();
    await choose(/^From a web page/);
    expect(screen.queryByRole("textbox", { name: "Korean text" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Address of the article" })).toBeVisible();
    await choose(/^Subtitle file/);
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Add the subtitles" })).toBeDisabled();
  });
});

describe("Make practice sentences", () => {
  it("sends the topic, the number, the level and the title, and opens the new lesson", async () => {
    const { asked, user } = await openPage();
    await user.type(topic(), "ordering coffee");
    expect(screen.getByRole("textbox", { name: "Title (optional)" })).toHaveAttribute("placeholder", "Ordering coffee");
    expect(screen.getByText("New words go to your cards only when you add them.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Make 10 sentences" }));
    await isReading();
    expect(asked("content/generatePracticeSentences").map(({ input }) => input)).toEqual([
      { topic: "ordering coffee", sentenceCount: 10, difficulty: 1, confirmDuplicate: false },
    ]);
  });

  it("the number is a slider from 5 to 30", async () => {
    const { asked, user } = await openPage();
    const slider = screen.getByRole("slider", { name: "How many sentences?" });
    const is = (count: number) => {
      expect(slider).toHaveAttribute("aria-valuenow", String(count));
      expect(slider).toHaveAttribute("aria-valuetext", `${count} sentences`);
      expect(screen.getByRole("button", { name: `Make ${count} sentences` })).toBeInTheDocument();
      expect(slider.querySelectorAll("[data-chosen]")).toHaveLength(count);
    };
    is(10);
    slider.focus();
    await user.keyboard("{ArrowRight}{ArrowUp}");
    is(12);
    await user.keyboard("{ArrowLeft}{ArrowDown}{ArrowDown}");
    is(9);
    await user.keyboard("{End}{ArrowRight}");
    is(30);
    await user.keyboard("{Home}{ArrowLeft}");
    is(5);

    const squares = slider.querySelectorAll("[data-count]");
    expect(squares).toHaveLength(30);
    await user.click(squares[16]!);
    is(17);
    await user.click(squares[1]!);
    is(5);

    await user.type(topic(), "x");
    await user.click(screen.getByRole("radio", { name: /고급/ }));
    await user.type(screen.getByRole("textbox", { name: "Title (optional)" }), " My café ");
    await user.click(screen.getByRole("button", { name: "Make 5 sentences" }));
    await isReading();
    expect(asked("content/generatePracticeSentences")[0]!.input).toEqual({
      topic: "x", title: "My café", sentenceCount: 5, difficulty: 3, confirmDuplicate: false,
    });
  });

  it("does not start with Enter, because it costs money", async () => {
    const { asked, user } = await openPage();
    await user.type(topic(), "coffee{Enter}");
    expect(asked("content/generatePracticeSentences")).toEqual([]);
  });

  it("the limit says what still works, and keeps the topic", async () => {
    const { user } = await openPage({
      "content/generatePracticeSentences": () => ({ ok: false, reason: "provider-unavailable", message: LIMIT }),
    });
    await user.type(topic(), "coffee");
    await user.click(screen.getByRole("button", { name: "Make 10 sentences" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `${LIMIT}Your topic stays here. You can still paste text or use a subtitle file.`,
    );
    expect(screen.getAllByText(LIMIT)).toHaveLength(1);
    expect(topic()).toHaveValue("coffee");
  });

  it("says that it works, asks only once, and does not open a lesson after the learner left", async () => {
    let finish = (_: unknown) => {};
    const { asked, list, user } = await openPage({
      "content/generatePracticeSentences": () => new Promise((resolve) => (finish = resolve)),
    });
    await user.type(topic(), "coffee");
    await user.click(screen.getByRole("button", { name: "Make 10 sentences" }));
    await user.click(screen.getByRole("button", { name: "Making 10 sentences..." }));
    expect(asked("content/generatePracticeSentences")).toHaveLength(1);

    // The lesson is saved anyway, so there is nothing to lose.
    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await screen.findByText("Weekend at the market");
    const lesson = libraryLesson("added", "Coffee");
    list.lessons = [...list.lessons, lesson];
    finish({ ok: true, item: lesson, blocks: [] });
    expect(await screen.findByText("Coffee")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Reading view" })).toBeNull();
  });
});

describe("Paste Korean text", () => {
  it("counts the sentences as the server does", async () => {
    const { asked, choose, user } = await openPage();
    await choose(/^Paste Korean text/);
    const field = screen.getByRole("textbox", { name: "Korean text" });
    for (const [text, count] of [
      ["주말에 친구를 만났어요. 시장에 갔어요! 맛있었어요?", "3 sentences."],
      ["노래 첫 줄\n노래 둘째 줄", "2 sentences."],
      ["물이 끓어요. 차를 마셔요.\n\n비가 와요.", "3 sentences, 1 space."],
      ["빵", "1 sentence."],
    ] as const) {
      fireEvent.change(field, { target: { value: text } });
      expect(await screen.findByText(count)).toBeVisible();
      expect(count).toMatch(new RegExp(`^${splitKoreanArticleSentences(text).length} `));
    }
    expect(screen.getByRole("textbox", { name: "Title (optional)" })).toHaveAttribute("placeholder", "Uses the first sentence");
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    await isReading();
    expect(asked("content/createArticleFromPaste")[0]!.input).toEqual({ text: "빵", difficulty: 1, confirmDuplicate: false });
  });

  it("the same text again names the lesson, and a changed text is a new question", async () => {
    const { asked, choose, user } = await openPage({
      "content/createArticleFromPaste": ({ confirmDuplicate }: { confirmDuplicate: boolean }) =>
        confirmDuplicate
          ? { ok: true, item: libraryLesson("added", "x"), blocks: [] }
          : { ok: false, reason: "duplicate-warning", message: "You already have this lesson.", matchingItemIds: ["market"] },
    });
    await choose(/^Paste Korean text/);
    const field = screen.getByRole("textbox", { name: "Korean text" });
    await user.type(field, "빵");
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    expect(await screen.findByText("You have this text already, in the lesson “Weekend at the market”.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save it again" })).toBeVisible();

    await user.type(field, "!");
    expect(screen.queryByText(/^You have this text already/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    await user.click(await screen.findByRole("button", { name: "Save it again" }));
    await isReading();
    expect(asked("content/createArticleFromPaste").map(({ input }) => input.confirmDuplicate)).toEqual([false, false, true]);
  });
});

describe("From a web page", () => {
  it("shows a refused address under the field, once, and keeps it", async () => {
    const reason = "Sona can only import pages from the public Internet. You can paste the text instead.";
    const { choose, user } = await openPage({
      "content/createArticleFromUrl": () => ({ ok: false, reason: "scrape-failed", message: reason }),
    });
    await choose(/^From a web page/);
    const field = screen.getByRole("textbox", { name: "Address of the article" });
    await user.type(field, "http://10.0.0.1/a");
    await user.click(screen.getByRole("button", { name: "Get the article" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(reason);
    expect(screen.getAllByText(reason)).toHaveLength(1);
    expect(field).toHaveValue("http://10.0.0.1/a");
    // Before the level.
    expect(screen.getByRole("alert").compareDocumentPosition(screen.getByRole("radiogroup", { name: "Level" }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});

describe("Subtitle file", () => {
  async function openFiles() {
    const page = await openPage();
    await page.choose(/^Subtitle file/);
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const box = screen.getByRole("button", { name: "Choose a file" }).closest("[data-drop]")!;
    return { ...page, box, input, button: () => screen.getByRole("button", { name: "Add the subtitles" }) };
  }

  it("takes a chosen file and a dropped one", async () => {
    const { asked, box, button, input, user } = await openFiles();
    await user.upload(input, file("first.srt", "1"));
    expect(await screen.findByText("first.srt")).toBeVisible();
    fireEvent.drop(box, { dataTransfer: { files: [file("second.srt", "2")] } });
    expect(await screen.findByText("second.srt")).toBeVisible();
    expect(screen.queryByText("first.srt")).toBeNull();
    await user.click(button());
    await isReading();
    expect(asked("content/importSrt")[0]!.input).toEqual({
      fileName: "second.srt", fileContent: "2", difficulty: 1, confirmDuplicate: false,
    });
  });

  it.each([
    ["The file is empty.", () => file("a.srt", "")],
    ["The file is larger than 1 MB. Choose a smaller one.", () => file("a.srt", "x".repeat(1_000_001))],
    ["Sona could not read this file.", () => Object.assign(new File(["x"], "a.srt"), { text: async () => Promise.reject(new Error()) })],
    ["Choose a subtitle file that ends with .srt.", () => file("photo.png", "x")],
  ])("%s", async (reason, make) => {
    const { box, button } = await openFiles();
    fireEvent.drop(box, { dataTransfer: { files: [make()] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(reason);
    expect(button()).toBeDisabled();
  });
});

describe("leaving", () => {
  it("without new text goes back at once", async () => {
    const { user } = await openPage();
    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    expect(await screen.findByText("Weekend at the market")).toBeVisible();
  });

  it("with new text asks first", async () => {
    const { user } = await openPage();
    await user.type(topic(), "coffee");
    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Keep writing" }));
    expect(topic()).toHaveValue("coffee");
    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(await screen.findByText("Weekend at the market")).toBeVisible();
  });
});

describe("on a phone", () => {
  it("the ways come first, then the fields, and the way back keeps the text", async () => {
    const { choose, user } = await openPage({}, true);
    expect(screen.queryByRole("textbox")).toBeNull();
    await choose(/^Make practice sentences/);
    expect(await screen.findByRole("heading", { name: "Make practice sentences" })).toBeVisible();
    expect(screen.queryByRole("group", { name: "Ways to add a lesson" })).toBeNull();
    await user.type(topic(), "coffee");

    await user.click(screen.getByRole("link", { name: "Back to Add a lesson" }));
    expect(screen.getByRole("group", { name: "Ways to add a lesson" })).toBeVisible();
    await choose(/^Make practice sentences/);
    expect(topic()).toHaveValue("coffee");
  });

  it("the server refuses, and the text stays", async () => {
    const { choose, user } = await openPage({ "content/createArticleFromPaste": () => new Refusal(500, "x") }, true);
    await choose(/^Paste Korean text/);
    await user.type(screen.getByRole("textbox", { name: "Korean text" }), "빵");
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeVisible());
    expect(screen.getByRole("textbox", { name: "Korean text" })).toHaveValue("빵");
  });
});
