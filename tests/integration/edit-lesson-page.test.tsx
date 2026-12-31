// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContentEditView } from "../../apps/renderer/components/reading/content-edit-view";
import { chooseEditView } from "../setup/edit-view";

beforeEach(() => void chooseEditView("list"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SENTENCES = ["첫 문장이에요.", "둘째 문장이에요.", "셋째 문장이에요."];

function openEdit(answer: unknown = { ok: true }) {
  const onSave = vi.fn(async (_input: any) => answer as any);
  const onDiscard = vi.fn();
  render(
    <ContentEditView
      contentItemId="lesson"
      initialBlocks={SENTENCES.map((korean, index) => ({ id: `s${index + 1}`, korean, sentenceOrdinal: index + 1 })) as any}
      initialDifficulty={1}
      initialTitle="The lesson"
      onDiscard={onDiscard}
      onSave={onSave}
      source={{ text: "From a web page", url: "https://example.com/a" }}
    />,
  );
  return { onDiscard, onSave, user: userEvent.setup() };
}

const click = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("button", { name }));
const saveButton = () => screen.getByRole("button", { name: "Save changes" });

describe("Edit lesson", () => {
  it("says what changed, and saves exactly that", async () => {
    const { onSave, user } = openEdit();
    expect(saveButton()).toBeDisabled();

    await user.type(screen.getByRole("textbox", { name: "Sentence 1" }), " 네.");
    expect(screen.getByText(/^1 sentence changed\./)).toBeInTheDocument();
    expect(screen.getByText("Edited")).toBeInTheDocument();

    // The button for a new sentence is after the sentence that has the focus.
    expect(screen.getAllByRole("button", { name: /^Add a sentence after/ })).toHaveLength(1);
    await click(user, "Add a sentence after sentence 1");
    expect(screen.getByRole("textbox", { name: "Sentence 2" })).toHaveFocus();
    await user.keyboard("새 문장.");
    await click(user, "Delete sentence 4");
    expect(screen.getByText(/^1 sentence changed, 1 new, 1 deleted\./)).toBeInTheDocument();

    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith({
      contentItemId: "lesson",
      blockOps: [],
      lines: ["첫 문장이에요. 네.", "새 문장.", "둘째 문장이에요."].map((korean) => ({ korean, startsParagraph: false })),
      expected: { title: "The lesson", difficulty: 1, sentences: SENTENCES, paragraphStarts: [] },
    });
  });

  it("shows the web address as a link in a new tab, and not as a field", () => {
    openEdit();
    const link = screen.getByRole("link", { name: "example.com/a" });
    expect(link).toHaveAttribute("href", "https://example.com/a");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.queryByDisplayValue(/example\.com/)).toBeNull();
  });

  it("can add a sentence at the start", async () => {
    const { onSave, user } = openEdit();
    await user.click(screen.getByRole("textbox", { name: "Sentence 1" }));
    await click(user, "Add a sentence at the start");
    await user.keyboard("맨 앞.");
    await user.click(saveButton());
    expect(onSave.mock.calls[0]![0].lines.map(({ korean }: any) => korean)).toEqual(["맨 앞.", ...SENTENCES]);
  });

  it("does not count a sentence that has its old text again", async () => {
    const { user } = openEdit();
    await user.type(screen.getByRole("textbox", { name: "Sentence 2" }), "a{Backspace}");
    expect(screen.queryByText("Edited")).toBeNull();
    expect(saveButton()).toBeDisabled();
  });

  it("keeps the text when it was not saved, and says why", async () => {
    const { user } = openEdit({ ok: false, reason: "changed", message: "The lesson was changed on another device." });
    await user.type(screen.getByRole("textbox", { name: "Title" }), "!");
    await user.click(saveButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("The lesson was changed on another device.");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("The lesson!");
  });

  it("leaves at once without changes, and asks first with changes", async () => {
    const { onDiscard, user } = openEdit();
    await click(user, "Discard");
    expect(onDiscard).toHaveBeenCalledTimes(1);

    await user.type(screen.getByRole("textbox", { name: "Title" }), "!");
    await click(user, "Stop editing");
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeInTheDocument();
    await click(user, "Keep editing");
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });
});
