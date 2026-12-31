// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContentEditView } from "../../apps/renderer/components/reading/content-edit-view";
import { chooseEditView } from "../setup/edit-view";

beforeEach(() => void chooseEditView("list"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** "하나 둘 /셋 넷": a space before 셋. */
function openEdit(lines = "하나 둘 /셋 넷 /다섯 여섯", { isSong = true } = {}) {
  const onSave = vi.fn(async (_input: any) => ({ ok: true }) as any);
  const onDiscard = vi.fn();
  const initialBlocks = lines.split(" ").map((line, index) => ({
    id: `s${index + 1}`,
    korean: line.replace("/", ""),
    sentenceOrdinal: index + 1,
    ...(line.startsWith("/") && { startsParagraph: true }),
  }));
  render(
    <ContentEditView
      contentItemId="lesson"
      initialBlocks={initialBlocks as any}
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

type User = ReturnType<typeof userEvent.setup>;
const button = (name: string) => screen.getByRole("button", { name });
const line = (number: number) => screen.getByRole("textbox", { name: `Line ${number}` });
const choose = (user: User, number: number) => user.click(line(number));
const addSpace = async (user: User, number: number) => {
  await choose(user, number);
  await user.click(button(`Add a space after line ${number}`));
};
const removeSpace = (user: User, number: number) => user.click(button(`Remove the space after line ${number}`));
const savedLines = (text: string) =>
  text.split(" ").map((korean) => ({ korean: korean.replace("/", ""), startsParagraph: korean.startsWith("/") }));
const saveButton = () => button("Save changes");
/** The lines on the page, with "/" where a space is, and "+" for a new one. */
function shown() {
  return [...document.querySelectorAll<HTMLElement>("textarea, [data-space]")]
    .map((part) => (part instanceof HTMLTextAreaElement ? `${part.value} ` : within(part).queryByText("New") ? "+/" : "/"))
    .join("")
    .trim();
}
/** Without the lines that stay. Null when nothing changed. */
function changes() {
  const text = document.querySelector('[data-part="changes"]')!.textContent!.replace(/\u00a0/g, " ");
  return text === "The text is the same as before."
    ? null
    : text.replace(/ (\d+ stays? as (it is|they are)|No old (line|sentence) stays)\.$/, "");
}

describe("the buttons", () => {
  it("stand under the chosen line: a line and a space", async () => {
    const { user } = openEdit();
    await choose(user, 1);
    expect(button("Add a line after line 1")).toHaveTextContent("Add a line here");
    expect(button("Add a space after line 1")).toHaveTextContent("Add a space here");
    expect(screen.getAllByRole("button", { name: /^Add a space/ })).toHaveLength(1);
    // Above line 1 there is none for a space.
    expect(button("Add a line at the start")).toBeVisible();
  });

  it("say sentence for a text", async () => {
    const { user } = openEdit("하나 둘 /셋", { isSong: false });
    await user.click(screen.getByRole("textbox", { name: "Sentence 1" }));
    expect(button("Add a space after sentence 1")).toBeVisible();
    expect(button("Remove the space after sentence 2")).toBeVisible();
  });

  it("after the last line there is only the one for a line", async () => {
    const { user } = openEdit();
    await choose(user, 6);
    expect(button("Add a line after line 6")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Add a space/ })).toBeNull();
  });

  it("the one for a space does nothing when the space is there, and keeps the focus", async () => {
    const { user } = openEdit();
    await choose(user, 2);
    const add = button("Add a space after line 2");
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(add).toBeEnabled();
    await user.click(add);
    expect(shown()).toBe("하나 둘 /셋 넷 /다섯 여섯");
    expect(changes()).toBeNull();
  });
});

describe("a new space", () => {
  it("comes under the line, and the cursor stays in the line", async () => {
    const { user } = openEdit();
    await addSpace(user, 1);
    expect(shown()).toBe("하나 +/둘 /셋 넷 /다섯 여섯");
    expect(line(1)).toHaveFocus();
    expect(changes()).toBe("1 space added.");
    expect(screen.getByText("Space added after line 1.")).toHaveAttribute("role", "status");
    expect(saveButton()).toBeEnabled();
  });

  it("with the keyboard, the focus stays on the button", async () => {
    const { user } = openEdit();
    await choose(user, 1);
    button("Add a space after line 1").focus();
    await user.keyboard("{Enter}");
    expect(shown()).toBe("하나 +/둘 /셋 넷 /다섯 여섯");
    expect(button("Add a space after line 1")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(changes()).toBe("1 space added.");
  });

  it("an empty new line does not take the focus back", async () => {
    const { user } = openEdit();
    await choose(user, 6);
    await user.click(button("Add a line after line 6"));
    expect(line(7)).toHaveFocus();
    await removeSpace(user, 2);
    expect(button("Add a space after line 2")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(button("Add a space after line 2")).toHaveFocus();
    await user.type(line(1), "!");
    expect(line(1)).toHaveFocus();
    expect(shown()).toBe("하나! 둘 /셋 넷 /다섯 여섯");
  });

  it("taken away again is no change", async () => {
    const { onDiscard, user } = openEdit();
    await addSpace(user, 1);
    await removeSpace(user, 1);
    expect(changes()).toBeNull();
    expect(saveButton()).toBeDisabled();
    await user.click(button("Discard"));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it("asks before leaving", async () => {
    const { onDiscard, user } = openEdit();
    await addSpace(user, 1);
    await user.click(button("Stop editing"));
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeInTheDocument();
    expect(onDiscard).not.toHaveBeenCalled();
  });
});

describe("the X", () => {
  it("chooses the line above, so one tap brings the space back", async () => {
    const { user } = openEdit();
    await choose(user, 6);
    await removeSpace(user, 2);
    expect(shown()).toBe("하나 둘 셋 넷 /다섯 여섯");
    expect(changes()).toBe("1 space removed.");
    expect(button("Add a space after line 2")).toHaveFocus();
    expect(screen.getByText("Space removed.")).toHaveAttribute("role", "status");

    await user.keyboard("{Enter}");
    expect(shown()).toBe("하나 둘 /셋 넷 /다섯 여섯");
    expect(changes()).toBeNull();
    expect(saveButton()).toBeDisabled();
  });
});

describe("the first press", () => {
  // In a browser, a button that moves before the finger goes up gets no click.
  it.each(["Remove the space after line 4", "Delete line 5", "Delete line 1", "Add a line after line 2", "Add a space after line 2"])(
    "on “%s” moves nothing before the click",
    async (name) => {
      const { user } = openEdit("하나 둘 셋 넷 /다섯 여섯");
      await choose(user, 2);
      expect(fireEvent.mouseDown(button(name))).toBe(false);
      await user.pointer({ keys: "[MouseLeft>]", target: button(name) });
      expect(line(2)).toHaveFocus();
      expect(button("Add a line after line 2")).toBeVisible();
      expect(screen.queryByRole("button", { name: "Add a line at the start" })).toBeNull();
    },
  );

  it("a press in a text still puts the cursor there", async () => {
    openEdit();
    expect(fireEvent.mouseDown(line(3))).toBe(true);
  });
});

describe("what happens to a space", () => {
  it.each<[string, number[], string]>([
    ["the first line of a paragraph", [3], "하나 둘 /넷 /다섯 여섯"],
    ["a whole paragraph", [3, 3], "하나 둘 /다섯 여섯"],
    ["the first lines of the lesson", [1, 1], "셋 넷 /다섯 여섯"],
    ["the last paragraph", [6, 5], "하나 둘 /셋 넷"],
    ["the last paragraph, from its first line", [5, 5], "하나 둘 /셋 넷"],
  ])("%s is deleted", async (_name, numbers, expected) => {
    const { user } = openEdit();
    for (const number of numbers) {
      await user.click(button(`Delete line ${number}`));
    }
    expect(shown()).toBe(expected);
    // Only the lines count: nobody touched a space.
    expect(changes()).toBe(`${numbers.length} line${numbers.length === 1 ? "" : "s"} deleted.`);
  });

  it("a new line after the last one of a paragraph is above the space", async () => {
    const { onSave, user } = openEdit();
    await choose(user, 2);
    await user.click(button("Add a line after line 2"));
    await user.keyboard("새");
    expect(shown()).toBe("하나 둘 새 /셋 넷 /다섯 여섯");
    expect(changes()).toBe("1 new line.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0]).toMatchObject({
      blockOps: [],
      lines: savedLines("하나 둘 새 /셋 넷 /다섯 여섯"),
    });
  });

  it("a new line at the start changes nothing", async () => {
    const { user } = openEdit();
    await choose(user, 1);
    await user.click(button("Add a line at the start"));
    await user.keyboard("영");
    expect(shown()).toBe("영 하나 둘 /셋 넷 /다섯 여섯");
    expect(changes()).toBe("1 new line.");
  });

  it("a new first line of a paragraph: a line, a space above it, and the X", async () => {
    const { onSave, user } = openEdit();
    await choose(user, 2);
    await user.click(button("Add a line after line 2"));
    await user.keyboard("새");
    await addSpace(user, 2);
    await removeSpace(user, 3);
    // The learner reads the same space as before, so it is no new one.
    expect(shown()).toBe("하나 둘 /새 셋 넷 /다섯 여섯");
    expect(changes()).toBe("1 new line.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0]).toMatchObject({
      blockOps: [],
      lines: savedLines("하나 둘 /새 셋 넷 /다섯 여섯"),
    });

    // Without the new line, all is as before.
    await user.click(button("Delete line 3"));
    expect(shown()).toBe("하나 둘 /셋 넷 /다섯 여섯");
    expect(saveButton()).toBeDisabled();
  });

  it("a deleted line does not hide what was done with the space", async () => {
    const { user } = openEdit();
    await removeSpace(user, 2);
    await user.click(button("Delete line 3"));
    expect(shown()).toBe("하나 둘 넷 /다섯 여섯");
    expect(changes()).toBe("1 line deleted. 1 space removed.");
  });
});

describe("saving", () => {
  it("says what changed, and sends the spaces and not an edit", async () => {
    const { onSave, user } = openEdit("하나 둘 셋 /넷");
    await addSpace(user, 1);
    await addSpace(user, 2);
    expect(changes()).toBe("2 spaces added.");
    await removeSpace(user, 3);
    expect(changes()).toBe("2 spaces added, 1 removed.");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith({
      contentItemId: "lesson",
      blockOps: [],
      lines: savedLines("하나 /둘 /셋 넷"),
      expected: { title: "The lesson", difficulty: 1, sentences: ["하나", "둘", "셋", "넷"], paragraphStarts: ["s4"] },
    });

    await user.type(line(1), "!");
    expect(changes()).toBe("1 line changed. 2 spaces added, 1 removed.");
  });

  it("without any space, it sends that there is none", async () => {
    const { onSave, user } = openEdit("하나 둘");
    await user.type(line(1), "!");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0]).toMatchObject({ lines: savedLines("하나! 둘"), expected: { paragraphStarts: [] } });
  });
});
