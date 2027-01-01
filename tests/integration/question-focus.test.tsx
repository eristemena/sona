// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { ContentEditView } from "../../apps/renderer/components/reading/content-edit-view.js";
import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { ThemeSettings } from "../../apps/renderer/components/settings/theme-settings.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { roleOf } from "../setup/links.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const button = (name: string) => screen.getByRole(roleOf(name), { name });

/** Opens a question with the keyboard, closes it with Esc and then with the safe button. */
async function closesTo(user: ReturnType<typeof userEvent.setup>, title: string, safe: string, opener: () => HTMLElement, open?: () => Promise<void>) {
  for (const key of ["{Escape}", "{Enter}"]) {
    opener().focus();
    await (open ?? (() => user.keyboard("{Enter}")))();
    expect(await screen.findByRole("dialog", { name: title })).toBeVisible();
    expect(button(safe)).toHaveFocus();
    await user.keyboard(key);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener()).toHaveFocus());
  }
}

describe("after a question, the focus is on the button that opened it", () => {
  it("in Settings", async () => {
    const KEY = { configured: true, lastValidatedAt: null, lastValidationState: "idle" };
    pretendServer({
      "settings/getThemePreference": () => "light",
      "settings/getStudyPreferences": () => ({
        roundSize: 5, koreanLevel: "topik-i-core", voiceKeyStatus: KEY, textKeyStatus: KEY,
        voiceName: "Hyunsu", squares: true, keepPlaying: true, speed: "slow",
      }),
      "settings/clearAnnotationCache": () => ({ removedEntries: 2 }),
    });
    pretendWindow({ isPhone: false });
    const user = userEvent.setup();
    render(<ThemeProvider><ThemeSettings /></ThemeProvider>);
    await screen.findByRole("heading", { name: "Reading" });

    await closesTo(user, "Clear the saved word answers?", "Keep them", () => button("Clear"));
    await closesTo(user, "Add the basic words again?", "Cancel", () => button("Add again"));

    // Also after a yes, because the button is still there.
    await user.click(button("Clear"));
    await user.click(button("Clear"));
    expect(await screen.findByText("The saved answers are gone.")).toBeVisible();
    await waitFor(() => expect(button("Clear")).toHaveFocus());
  });

  it("in Edit lesson", async () => {
    const user = userEvent.setup();
    const answer = { ok: false, reason: "block-has-review-cards", message: "A sentence has a card." };
    render(
      <ContentEditView
        contentItemId="lesson"
        initialBlocks={[{ id: "s1", korean: "첫 문장.", sentenceOrdinal: 1 }] as any}
        initialDifficulty={1}
        initialTitle="The lesson"
        onDiscard={vi.fn()}
        onSave={vi.fn(async () => answer as any)}
        source={{ text: "Pasted text", url: null }}
      />,
    );
    await user.type(screen.getByRole("textbox", { name: "Title" }), "!");

    await closesTo(user, "Leave without saving?", "Keep editing", () => button("Stop editing"));
    await closesTo(user, "Leave without saving?", "Keep editing", () => button("Discard"));
    await closesTo(user, "Save the changes?", "Go back", () => button("Save changes"));
  });

  it("in Add a lesson", async () => {
    libraryServer([libraryLesson("a", "The first")]);
    pretendWindow({ isPhone: false });
    const user = userEvent.setup();
    openAddress("/library/add");
    render(<ContentLibraryScreen />);
    await user.type(await screen.findByRole("textbox", { name: "What should it be about?" }), "coffee");
    await closesTo(user, "Leave without saving?", "Keep writing", () => button("Back to Library"));
  });

  it("in Review", async () => {
    pretendServer(reviewAnswers([reviewCard("c1", "빵", "bread")]).answers);
    const user = userEvent.setup();
    render(<ReviewScreen {...reviewCalls()} />);
    await screen.findByRole("heading", { name: "빵" });
    await user.keyboard(" ");
    await user.click(screen.getAllByRole("button", { name: "Edit card" })[0]!);
    await user.type(screen.getByRole("textbox", { name: "Meaning" }), "!");
    await closesTo(user, "Leave without saving?", "Keep editing", () => button("Stop for now"));
  });

  it("in the Library: on the three dots, also when the lesson stays", async () => {
    const { answers } = libraryServer([libraryLesson("a", "The first"), libraryLesson("b", "The second")]);
    pretendWindow({ isPhone: false });
    const user = userEvent.setup();
    render(<ContentLibraryScreen />);
    await screen.findByRole("link", { name: "Open The first" });

    const dots = () => button("More options for The first");
    const chooseDelete = () => user.keyboard("{Enter}{ArrowDown}{ArrowDown}{Enter}");
    await closesTo(user, "Delete The first?", "Keep it", dots, chooseDelete);

    const remove = answers["content/deleteContent"]!;
    answers["content/deleteContent"] = () => new Refusal(409, "This lesson has review cards.");
    dots().focus();
    await chooseDelete();
    await user.click(button("Delete lesson"));
    await user.click(await screen.findByRole("button", { name: "Close" }));
    await waitFor(() => expect(dots()).toHaveFocus());

    answers["content/deleteContent"] = remove;
    await chooseDelete();
    await user.click(button("Delete lesson"));
    await waitFor(() => expect(button("Open The second")).toHaveFocus());
    // It stays there.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(button("Open The second")).toHaveFocus();
  });
});
