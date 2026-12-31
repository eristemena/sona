// @vitest-environment jsdom

import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { countChanges, matchLines, readRows, writeText } from "@sona/domain/content/edited-lines";

import { ContentEditView } from "../../apps/renderer/components/reading/content-edit-view";
import { describeChanges, describeCut, describeLongLines } from "../../apps/renderer/lib/edit-changes";
import { chooseEditView } from "../setup/edit-view";

let saved = new Map<string, string>();
beforeEach(() => {
  saved = chooseEditView();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (document as { execCommand?: unknown }).execCommand;
});

/** "/" stands for a space before the line. */
function openEdit(lines = ["하나", "둘", "/셋", "넷"], { answer = { ok: true } as unknown, isSong = true } = {}) {
  const onSave = vi.fn(async (_input: any) => answer as any);
  const onDiscard = vi.fn();
  const blocks = lines.map((line, index) => ({
    id: `s${index + 1}`,
    korean: line.replace(/^\//, ""),
    sentenceOrdinal: index + 1,
    ...(line.startsWith("/") && { startsParagraph: true }),
  }));
  render(
    <ContentEditView
      contentItemId="lesson"
      initialBlocks={blocks as any}
      initialDifficulty={1}
      initialTitle="The lesson"
      isSong={isSong}
      onDiscard={onDiscard}
      onSave={onSave}
      source={{ text: "Pasted text", url: null } as any}
    />,
  );
  return { onDiscard, onSave, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole("button", { name });
const saveButton = () => button("Save changes");
const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text of the lesson" });
const choice = (name: "Text" | "List") => screen.getByRole("radio", { name });
/** A new text of the whole field. */
const write = (text: string) => fireEvent.change(field(), { target: { value: text } });
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`);
const shownText = (name: string) => part(name)?.textContent?.replace(/\s+/g, " ").trim() ?? null;
const changes = () => shownText("changes");
const long = () => shownText("cut");
/** "1", "2!", "", "3": the numbers beside the field, "!" for a red one, and "" for an empty row. */
const numbers = () =>
  [...document.querySelectorAll<HTMLElement>("[data-row]")].map(
    (row) => `${row.querySelector("[data-number]")?.textContent ?? ""}${row.dataset.row === "marked" ? "!" : ""}`,
  );
const listFields = () => screen.queryAllByRole<HTMLTextAreaElement>("textbox", { name: /^(Line|Sentence) \d+$/ });
const setCursor = (element: HTMLTextAreaElement, from: number, to = from) => {
  element.focus();
  element.setSelectionRange(from, to);
};

describe("the text field", () => {
  it("opens first, with one row for each line and an empty one for each space", () => {
    openEdit();
    expect(choice("Text")).toBeChecked();
    expect(screen.getByRole("radiogroup", { name: "Edit as" })).toBeInTheDocument();
    expect(field()).toHaveValue("하나\n둘\n\n셋\n넷");
    expect(field()).toHaveAttribute("lang", "ko");
    expect(field()).not.toHaveFocus();
    expect(numbers()).toEqual(["1", "2", "", "3", "4"]);
    expect(document.querySelector("[data-row]")!.closest("[aria-hidden]")).toHaveAttribute("aria-hidden", "true");
    expect(shownText("count")).toBe("4 lines, 1 space. Each line stays one line. An empty line makes a space.");
    expect(changes()).toBe("The text is the same as before.");
    expect(saveButton()).toBeDisabled();
  });

  it("says sentence for a text", () => {
    openEdit(["하나.", "둘."], { isSong: false });
    expect(shownText("count")).toBe("2 sentences. Each line is one sentence. An empty line makes a space.");
    write("하나.");
    expect(changes()).toBe("1 sentence deleted. 1 stays as it is.");
  });

  it("marks new and changed lines, and says it", () => {
    openEdit(["고양이가 월세를 내요", "나는 아직 자고 있어요", "/소파 밑에 동전이 있어요"]);
    write("고양이가 월세를\n내요\n나는 아직 자고 있어요\n\n소파 밑에 동전이 있어요!\n새 줄이에요");
    expect(numbers()).toEqual(["1!", "2!", "3", "", "4!", "5!"]);
    expect(changes()).toBe("2 lines changed, 2 new. 1 stays as it is.");
    expect(shownText("count")).toMatch(/^5 lines, 1 space\. /);
    expect(saveButton()).toBeEnabled();
  });

  it("only blanks are no change", async () => {
    const { onDiscard, user } = openEdit();
    write("하나 \n둘\n\n\n셋\n  넷\n");
    expect(changes()).toBe("The text is the same as before.");
    expect(saveButton()).toBeDisabled();
    expect(numbers()).toEqual(["1", "2", "", "", "3", "4", ""]);
    await user.click(button("Discard"));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it("a moved line has no red mark", () => {
    openEdit(["하나", "둘", "셋", "넷"]);
    write("둘\n셋\n넷\n하나");
    expect(changes()).toBe("1 line moved. 3 stay as they are.");
    expect(numbers()).toEqual(["1", "2", "3", "4"]);
  });

  it("without any line there is only the help, and no save", async () => {
    const { user } = openEdit();
    await user.clear(field());
    expect(field()).toHaveAttribute("placeholder", "Write or paste the text");
    expect(shownText("count")).toBe("Each line stays one line. An empty line makes a space.");
    expect(changes()).toBe("Add at least one line. Then you can save.");
    expect(saveButton()).toBeDisabled();
    write("\n  \n");
    expect(saveButton()).toBeDisabled();
    // It is a change all the same.
    await user.click(button("Discard"));
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeInTheDocument();
  });

  it("a lesson with only a new title or level can be saved", async () => {
    const { onSave, user } = openEdit();
    await user.type(screen.getByRole("textbox", { name: "Title" }), "!");
    expect(changes()).toBe("The text is the same as before.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0]).toMatchObject({ title: "The lesson!", blockOps: [] });
  });

  it("an old line with a break inside is one row, and one that nobody can see is none", () => {
    openEdit(["하나\n둘", "\u200b", "셋"]);
    expect(field()).toHaveValue("하나 둘\n셋");
    expect(changes()).toBe("The text is the same as before.");
  });

  it("sends all lines and what it saw at the start", async () => {
    const { onSave, user } = openEdit();
    write("하나\n\n둘  \n새\n\n\n넷");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith({
      contentItemId: "lesson",
      blockOps: [],
      lines: [
        { korean: "하나", startsParagraph: false },
        { korean: "둘", startsParagraph: true },
        { korean: "새", startsParagraph: false },
        { korean: "넷", startsParagraph: true },
      ],
      expected: {
        title: "The lesson",
        difficulty: 1,
        sentences: ["하나", "둘", "셋", "넷"],
        paragraphStarts: ["s3"],
      },
    });
  });

  it("writes nothing into the field while the learner types, also in a letter that is not finished", () => {
    openEdit(["하나", "둘"]);
    const element = field();
    const own = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!;
    const written: string[] = [];
    const cursor = vi.spyOn(element, "setSelectionRange");

    setCursor(element, 2);
    cursor.mockClear();
    fireEvent.compositionStart(element);
    // As in Safari and Chrome: the browser has written the letter before React knows of it.
    vi.spyOn(HTMLTextAreaElement.prototype, "value", "set").mockImplementation(function (this: HTMLTextAreaElement, text) {
      written.push(text);
      own.set!.call(this, text);
    });
    for (const text of ["하나ㅅ\n둘", "하나세\n둘", "하나셋\n둘"]) {
      own.set!.call(element, text);
      fireEvent(element, createEvent("input", element, { isComposing: true, bubbles: true }));
    }
    fireEvent.compositionEnd(element);

    expect(written).toEqual([]);
    expect(cursor).not.toHaveBeenCalled();
    expect(element).toHaveValue("하나셋\n둘");
    expect(numbers()).toEqual(["1!", "2"]);
  });

  it("a pasted text with other line breaks gets normal ones", () => {
    openEdit(["하나"]);
    setCursor(field(), 2);
    fireEvent.paste(field(), { clipboardData: { getData: () => "\u2028둘\u2029셋" } });
    expect(field()).toHaveValue("하나\n둘\n셋");
    expect(numbers()).toEqual(["1", "2!", "3!"]);
  });

  it("shows the question about lost cards, and saves after a yes", async () => {
    const message = "1 card will be lost: 우산. Its word is not in the new lines.";
    const { onSave, user } = openEdit(undefined, { answer: { ok: false, reason: "block-has-review-cards", message } });
    write("하나");
    await user.click(saveButton());
    expect(screen.getByRole("dialog", { name: "Save the changes?" })).toHaveTextContent(message);
    await user.click(button("Save anyway"));
    expect(onSave.mock.calls[1]![0]).toMatchObject({
      acknowledgeReviewCardDeletion: true,
      lines: [{ korean: "하나", startsParagraph: false }],
    });
  });

  it("an error stands at the place of the changes, and the text stays", async () => {
    const { user } = openEdit(undefined, { answer: { ok: false, reason: "changed", message: "It was changed." } });
    write("하나");
    await user.click(saveButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("It was changed.");
    expect(part("changes")).toBeNull();
    expect(field()).toHaveValue("하나");
  });
});

describe("the switch", () => {
  const TEXT = "하나\n둘 새\n\n셋\n넷";

  it("keeps all changes, and both views say the same", async () => {
    const { onSave, user } = openEdit();
    write(TEXT);
    const inText = changes();
    expect(inText).toBe("1 line changed. 3 stay as they are.");
    await user.click(choice("List"));
    expect(listFields().map(({ value }) => value)).toEqual(["하나", "둘 새", "셋", "넷"]);
    expect(changes()).toBe(inText);
    expect(shownText("count")).toBe("4 lines, 1 space.");
    expect(screen.getByText("Edited")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Line 4" }), "!");
    await user.click(button("Remove the space after line 2"));
    await user.click(choice("Text"));
    expect(field()).toHaveValue("하나\n둘 새\n셋\n넷!");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0].lines.map(({ korean }: any) => korean)).toEqual(["하나", "둘 새", "셋", "넷!"]);
  });

  it("is saved on this device", async () => {
    const { user } = openEdit();
    await user.click(choice("List"));
    expect([...saved]).toEqual([["sona-edit-as", "list"]]);
    cleanup();
    openEdit();
    expect(choice("List")).toBeChecked();
    expect(listFields()).toHaveLength(4);
  });

  it("works without that place too", async () => {
    const refuse = () => {
      throw new Error("no");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
    const { user } = openEdit();
    await user.click(choice("List"));
    expect(listFields()).toHaveLength(4);
  });

  it("the cursor goes along from the text, to the same letter", async () => {
    const { user } = openEdit();
    setCursor(field(), "하나\n둘\n\n셋".length);
    await user.click(choice("List"));
    const line = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Line 3" });
    expect(line).toHaveFocus();
    expect(line.selectionStart).toBe(1);
    expect(button("Add a line after line 3")).toBeVisible();
  });

  it("and from the list", async () => {
    chooseEditView("list");
    const { user } = openEdit();
    setCursor(screen.getByRole("textbox", { name: "Line 3" }), 1);
    await user.click(choice("Text"));
    expect(field()).toHaveFocus();
    expect(field().selectionStart).toBe("하나\n둘\n\n셋".length);
  });

  it("in an empty row, the cursor goes to the line before it", async () => {
    const { user } = openEdit();
    setCursor(field(), "하나\n둘\n".length);
    await user.click(choice("List"));
    expect(screen.getByRole("textbox", { name: "Line 2" })).toHaveFocus();
  });

  it("without a cursor in the text, no field gets the focus: a phone would open its keyboard", async () => {
    const { user } = openEdit();
    await user.click(choice("List"));
    expect(document.activeElement?.tagName).not.toBe("TEXTAREA");
    await user.click(choice("Text"));
    expect(document.activeElement?.tagName).not.toBe("TEXTAREA");
  });

  it("an empty lesson has a button for the first line in the list", async () => {
    const { user } = openEdit();
    write("");
    await user.click(choice("List"));
    expect(changes()).toBe("Add at least one line. Then you can save.");
    await user.click(button("Add a line at the start"));
    await user.keyboard("새");
    expect(changes()).toBe("1 new line, 4 deleted. No old line stays.");
  });
});

describe("the list", () => {
  beforeEach(() => chooseEditView("list"));
  const line = (number: number) => screen.getByRole<HTMLTextAreaElement>("textbox", { name: `Line ${number}` });
  const values = () => listFields().map(({ value }) => value);

  it("Enter cuts the line, and the cursor is at the start of the new one", async () => {
    const { user } = openEdit(["하나 둘 셋", "넷"]);
    setCursor(line(1), 3);
    await user.keyboard("{Enter}");
    expect(values()).toEqual(["하나 ", "둘 셋", "넷"]);
    expect(line(2)).toHaveFocus();
    expect(line(2).selectionStart).toBe(0);
    expect(changes()).toBe("1 line changed, 1 new. 1 stays as it is.");
  });

  it("Enter at the end makes an empty line, that does not count yet", async () => {
    const { user } = openEdit(["하나", "/둘"]);
    setCursor(line(1), 2);
    await user.keyboard("{Enter}");
    expect(values()).toEqual(["하나", "", "둘"]);
    expect(line(2)).toHaveFocus();
    expect(changes()).toBe("The text is the same as before.");
    expect(button("Remove the space after line 2")).toBeVisible();
    await user.keyboard("새");
    expect(changes()).toBe("1 new line. 2 stay as they are.");
    expect(screen.getByText("New")).toBeInTheDocument();
  });

  it("a pasted text becomes more lines, with its spaces", async () => {
    const { user } = openEdit(["하나", "둘"]);
    setCursor(line(1), 2);
    await user.paste(" 둘째\n\n셋째\u2028넷째");
    expect(values()).toEqual(["하나 둘째", "셋째", "넷째", "둘"]);
    expect(button("Remove the space after line 1")).toBeVisible();
    expect(line(3)).toHaveFocus();
    expect(line(3).selectionStart).toBe(2);
  });

  it("an emptied line counts as deleted, and is not sent", async () => {
    const { onSave, user } = openEdit(["하나", "/둘", "셋"]);
    await user.clear(line(2));
    expect(changes()).toBe("1 line deleted. 2 stay as they are.");
    expect(shownText("count")).toBe("2 lines, 1 space.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0].lines).toEqual([
      { korean: "하나", startsParagraph: false },
      { korean: "셋", startsParagraph: true },
    ]);
  });

  it("has no cut into sentences", async () => {
    const { user } = openEdit(["하나."], { isSong: false });
    await user.type(screen.getByRole("textbox", { name: "Sentence 1" }), " 둘. 셋.");
    expect(long()).toBeNull();
  });
});

describe("cut into sentences", () => {
  const openText = () => openEdit(["하나 있어요.", "둘 있어요. 둘째예요.", "셋 있어요."], { isSong: false });

  it("asks only about new and changed lines", () => {
    openText();
    expect(long()).toBeNull();
    write("하나 있어요. 하나 더. 또 하나.\n둘 있어요. 둘째예요.\n셋 있어요.");
    expect(long()).toBe("Line 1 has 3 sentences.Cut into sentences");
  });

  it("cuts all of them with one press, and “Undo” brings them back", async () => {
    const { user } = openText();
    const before = "하나 있어요. 하나 더.\n둘 있어요. 둘째예요.\n\n셋 있어요. 셋째예요. 끝이에요.\n새 줄";
    write(before);
    expect(long()).toBe("Lines 1 and 3 have more than one sentence.Cut into sentences");
    setCursor(field(), 0);
    await user.click(button("Cut into sentences"));
    const after = "하나 있어요.\n하나 더.\n둘 있어요. 둘째예요.\n\n셋 있어요.\n셋째예요.\n끝이에요.\n새 줄";
    expect(field()).toHaveValue(after);
    expect(field()).toHaveFocus();
    expect(field().selectionStart).toBe(after.length - "\n새 줄".length);
    expect(long()).toBe("2 lines are now 5 lines.Undo");
    expect(changes()).toBe("4 new sentences. 1 space added. 3 stay as they are.");

    await user.click(button("Undo"));
    expect(field()).toHaveValue(before);
    expect(long()).toBe("Lines 1 and 3 have more than one sentence.Cut into sentences");
  });

  it("“Undo” goes away with the next letter", async () => {
    const { user } = openText();
    write("하나 있어요. 하나 더.");
    await user.click(button("Cut into sentences"));
    expect(long()).toBe("Line 1 is now 2 lines.Undo");
    write(`${field().value}!`);
    expect(long()).toBeNull();
  });

  it("is one step for the browser, so its own undo works", async () => {
    const { user } = openText();
    write("하나 있어요. 하나 더.\n둘 있어요. 둘째예요.\n셋 있어요. 셋째예요.\n넷");
    const steps: Array<[string, string]> = [];
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    (document as any).execCommand = vi.fn((command: string, _ui: boolean, text: string) => {
      const element = document.activeElement as HTMLTextAreaElement;
      const { selectionEnd, selectionStart, value } = element;
      steps.push([command, value.slice(selectionStart, selectionEnd)]);
      setValue.call(element, value.slice(0, selectionStart) + text + value.slice(selectionEnd));
      element.setSelectionRange(selectionStart + text.length, selectionStart + text.length);
      fireEvent.input(element);
      return true;
    });
    await user.click(button("Cut into sentences"));
    expect(steps).toEqual([["insertText", "하나 있어요. 하나 더.\n둘 있어요. 둘째예요.\n셋 있어요. 셋째예요."]]);
    expect(field()).toHaveValue("하나 있어요.\n하나 더.\n둘 있어요. 둘째예요.\n셋 있어요.\n셋째예요.\n넷");
    expect(long()).toBe("2 lines are now 4 lines.Undo");
    await user.click(button("Undo"));
    expect(steps).toHaveLength(2);
  });

  it("a press on the button leaves the focus where it is", () => {
    openText();
    write("하나 있어요. 하나 더.");
    expect(fireEvent.mouseDown(button("Cut into sentences"))).toBe(false);
    expect(fireEvent.mouseDown(choice("List").closest("label")!)).toBe(false);
  });

  it("is not there for a song, and the long line can be saved", async () => {
    openEdit(["하나"]);
    write("하나 있어요. 하나 더.");
    expect(long()).toBeNull();
    cleanup();
    const { onSave, user } = openText();
    write("하나 있어요. 하나 더.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0].lines).toEqual([{ korean: "하나 있어요. 하나 더.", startsParagraph: false }]);
  });
});

describe("the texts", () => {
  const plain = (text: string) => text.replace(/\u00a0/g, " ");
  const say = (before: string, after: string, isSong = true) => {
    const old = readRows(before);
    const rows = readRows(after);
    const { rest, text } = describeChanges(countChanges(old, rows, matchLines(old, rows)), { isSong });
    return plain([text, rest].filter(Boolean).join(" "));
  };

  it.each([
    ["가나\n다라", "가나\n다라", "The text is the same as before."],
    ["가나\n다라", "", "Add at least one line. Then you can save."],
    ["가나\n다라", "마바\n사아\n자차", "3 new lines, 2 deleted. No old line stays."],
    ["가나\n다라", "가나\n\n다라", "1 space added. 2 stay as they are."],
    ["가나\n\n다라\n마바", "가나\n다라\n\n마바", "1 space added, 1 removed. 3 stay as they are."],
    ["가나\n다라", "가나!\n다라!", "2 lines changed."],
    ["가나\n다라\n마바", "마바\n가나\n다라?", "1 line changed, 1 moved. 1 stays as it is."],
  ])("%j to %j", (before, after, expected) => expect(say(before, after)).toBe(expected));

  it("a number stays in one row with its word", () => {
    const old = readRows("가나\n다라\n마바");
    const rows = readRows("가나\n\n다라\n마바사");
    const { rest, text } = describeChanges(countChanges(old, rows, matchLines(old, rows)), { isSong: true });
    expect(text).toBe("1\u00a0line changed. 1\u00a0space added.");
    expect(rest).toBe("2\u00a0stay as they are.");
  });

  it.each([
    [[[4, 3]], "Line 4 has 3 sentences."],
    [[[2, 2], [3, 2]], "Lines 2 and 3 have more than one sentence."],
    [[[2, 2], [3, 2], [4, 5]], "Lines 2, 3 and 4 have more than one sentence."],
    [[[1, 2], [2, 2], [3, 2], [4, 5]], "4 lines have more than one sentence."],
  ])("long lines %j", (lines, expected) =>
    expect(plain(describeLongLines(lines.map(([number, count]) => ({ number: number!, count: count! }))))).toBe(expected));

  it.each([
    [[[4, 3]], "Line 4 is now 3 lines."],
    [[[2, 2], [3, 2], [4, 3]], "3 lines are now 7 lines."],
  ])("after the cut %j", (lines, expected) =>
    expect(plain(describeCut(lines.map(([number, count]) => ({ number: number!, count: count! }))))).toBe(expected));

  it("Text and List give the same lesson for the same text", () => {
    for (const text of ["가\n\n\n나 \n", "\n가\n나", "가  나\n\n다"]) {
      expect(writeText(readRows(text))).toBe(writeText(readRows(writeText(readRows(text)))));
    }
  });
});
