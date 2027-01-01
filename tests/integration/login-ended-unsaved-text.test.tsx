// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { openAddress } from "../setup/address.js";
import { endPretendServer, loginEnded, pretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";
import { setupUser } from "../setup/taps.js";

const MESSAGE = "Your login ended. Copy your new text, then reload the page.";

const lesson = {
  id: "l",
  title: "At the bakery",
  sourceType: "article",
  difficulty: 1,
  difficultyBadge: "초급",
  provenanceLabel: "Article paste",
  provenanceDetail: "초급",
  createdAt: 1,
  blockCount: 1,
};
const sentence = {
  id: "b",
  korean: "안녕",
  romanization: null,
  tokens: null,
  annotations: {},
  difficulty: 1,
  sourceType: "article",
  audioOffset: null,
  sentenceOrdinal: 1,
  createdAt: 1,
};

afterEach(() => {
  cleanup();
  endPretendServer();
});

/** From now on, every request finds out that the login has ended. */
function endLogin(answers: Record<string, unknown>) {
  for (const method of [
    ...Object.keys(answers),
    "settings/getThemePreference",
    "content/updateContent",
    "content/createArticleFromPaste",
  ]) {
    // The reading page saves while it closes, and nobody waits for that.
    if (!method.startsWith("reading/")) {
      answers[method] = () => loginEnded;
    }
  }
}

/** After the login, the learner is on the same page again. */
const login = (page: string) => `/login?to=${encodeURIComponent(page)}`;

/** A request that has nothing to do with the open form. */
const anotherRequest = () => window.sona.settings.getThemePreference().catch(() => undefined);

function openLibrary() {
  const server = pretendServer({
    "content/listLibraryItems": () => [lesson],
    "content/getContentBlocks": () => [sentence],
    "reading/saveReadingProgress": () => ({}),
    "reading/flushExposureLog": () => ({}),
  });
  const user = setupUser();
  openAddress("/library");
  render(<ContentLibraryScreen />);
  return { ...server, user };
}

async function editLesson() {
  const app = openLibrary();
  await app.user.click(await screen.findByRole("link", { name: "Open At the bakery" }));
  await app.user.click(await screen.findByRole("button", { name: "Edit" }));
  const field = await screen.findByDisplayValue("안녕");
  return { ...app, field, leave: () => app.user.click(screen.getByRole("button", { name: "Stop editing" })) };
}

async function addLesson() {
  const app = openLibrary();
  await app.user.click(await screen.findByRole("button", { name: "Add a lesson" }));
  await app.user.click(await screen.findByRole("button", { name: /paste korean text/i }));
  const field = screen.getByLabelText("Korean text");
  return { ...app, field, leave: () => app.user.click(screen.getByRole("link", { name: "Back to Library" })) };
}

async function editCard() {
  openAddress("/review");
  const { answers } = reviewAnswers([reviewCard("c1", "빵", "안녕")]);
  const server = pretendServer(answers);
  const user = setupUser();
  render(<ReviewScreen {...reviewCalls()} />);
  await user.click(await screen.findByRole("button", { name: /^Show the meaning/ }));
  await user.click(await screen.findByRole("button", { name: /edit card/i }));
  const field = screen.getByLabelText("Meaning");
  return { ...server, user, field, leave: () => user.click(screen.getByRole("button", { name: "Cancel" })) };
}

for (const [name, open, save, here, after] of [
  ["Edit lesson", editLesson, "Save changes", "/lessons/l/edit", "/lessons/l"],
  ["Add a lesson", addLesson, "Save the text", "/library/add/text", "/library"],
  ["Edit card", editCard, "Save card", "/review", "/review"],
] as const) {
  describe(`the login ends in ${name}`, () => {
    it("Save keeps the page and the new text", async () => {
      const { answers, field, openedPages, user } = await open();
      await user.clear(field);
      await user.type(field, "새 글");

      endLogin(answers);
      await user.click(screen.getByRole("button", { name: save }));

      const messages = await screen.findAllByRole("alert");
      expect(messages.map(({ textContent }) => textContent)).toEqual([MESSAGE]);
      expect(screen.getByDisplayValue("새 글")).toBeVisible();
      expect(openedPages).toEqual([]);
    });

    it("another request keeps it too, and the login page opens when the text is discarded", async () => {
      const { answers, field, leave, openedPages, user } = await open();
      await user.clear(field);
      await user.type(field, "새 글");

      endLogin(answers);
      await anotherRequest();

      expect(await screen.findByText(MESSAGE)).toBeVisible();
      expect(screen.getByDisplayValue("새 글")).toBeVisible();
      expect(openedPages).toEqual([]);

      await leave();
      if (name === "Edit lesson" || name === "Edit card") {
        expect(openedPages).toEqual([]);
        await user.click(screen.getByRole("button", { name: "Discard changes" }));
      }
      if (name === "Add a lesson") {
        expect(openedPages).toEqual([]);
        await user.click(screen.getByRole("button", { name: "Leave" }));
      }
      await waitFor(() => expect(openedPages).toEqual([login(after)]));
    });

    it("without new text the login page opens", async () => {
      const { answers, openedPages } = await open();

      endLogin(answers);
      await anotherRequest();

      expect(openedPages).toEqual([login(here)]);
      expect(screen.queryByText(MESSAGE)).toBeNull();
    });

    it("the message goes away when the login works again", async () => {
      const { answers, field, openedPages, user } = await open();
      await user.type(field, "새 글");
      endLogin(answers);
      await anotherRequest();
      await screen.findByText(MESSAGE);

      answers["settings/getThemePreference"] = () => "dark";
      await anotherRequest();

      await waitFor(() => expect(screen.queryByText(MESSAGE)).toBeNull());
      expect(openedPages).toEqual([]);
    });
  });
}
