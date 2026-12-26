// @vitest-environment jsdom

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { ErrorMessage, LoadError } from "../../apps/renderer/components/ui/error-message.js";
import { openAddress } from "../setup/address.js";
import { openLesson } from "../setup/lesson.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, loginEnded, pretendServer, Refusal } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";

const ROOT = path.resolve(import.meta.dirname, "../..");
const CHANGED = "This lesson was changed in another tab. Copy your new text, then reload the page.";
const DELETED = "This lesson was deleted. Copy your new text, then reload the page.";
const NOT_FOUND = "That item was not found. Reload the page.";
const NEW_TEXT = "새 글";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const reloads = () => screen.queryAllByRole("button", { name: "Reload" });
const tryAgain = () => screen.queryByRole("button", { name: "Try again" });
/** The browser asks its own question before the page closes. */
const isAsked = () => !fireEvent(window, new Event("beforeunload", { cancelable: true }));

/** Every text in the code that tells the learner to reload the page. */
function textsInTheCode() {
  const files = ["apps/renderer/app", "apps/renderer/components", "apps/renderer/lib", "apps/server/src", "apps/server/login", ...readdirSync(path.join(ROOT, "packages")).map((name) => `packages/${name}/src`)]
    .flatMap((folder) => {
      try {
        return readdirSync(path.join(ROOT, folder), { recursive: true, encoding: "utf8" }).map((file) => path.join(ROOT, folder, file));
      } catch {
        return [];
      }
    })
    .filter((file) => /\.(tsx?|js|html)$/.test(file) && !file.endsWith(".d.ts"));
  const texts = files.flatMap((file) => {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    return [...code.matchAll(/["'`>]\s*([A-Z][^"'`<>]*reload the page[^"'`<>]*?)\s*["'`<]/gi)].map((match) => match[1]!);
  });
  return [...new Set(texts)];
}

describe("a message that says 'reload the page'", () => {
  const texts = textsInTheCode();

  it("the search finds the texts of the page, the server and the packages", () => {
    expect(texts).toEqual(
      expect.arrayContaining([
        "Your login ended. Copy your new text, then reload the page.",
        "This line was changed. Reload the page.",
        "Your cards have changed. Reload the page.",
        "Sona is not ready yet. Reload the page.",
        NOT_FOUND,
        CHANGED,
        DELETED,
      ]),
    );
  });

  it.each(texts)("has one button that does it: %s", async (text) => {
    const { version } = pretendServer({});
    const onRetry = vi.fn();
    for (const [index, message] of [<ErrorMessage key="a">{text}</ErrorMessage>, <LoadError key="b" message={text} onRetry={onRetry} />].entries()) {
      render(message);
      expect(screen.getByRole("alert")).toHaveTextContent(text);
      expect(tryAgain()).toBeNull();
      expect(reloads()).toHaveLength(1);
      expect(version.loads).toBe(index);
      await userEvent.click(reloads()[0]!);
      expect(version.loads).toBe(index + 1);
      cleanup();
    }
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("another message has no such button", () => {
    render(<ErrorMessage help="Try again.">The card was not saved.</ErrorMessage>);
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();
    render(<LoadError message="The lessons could not be loaded." onRetry={vi.fn()} />);
    expect(tryAgain()).toBeVisible();
    expect(reloads()).toEqual([]);
  });
});

async function openPage(address: string, change: Record<string, (input: any) => unknown> = {}) {
  const server = libraryServer([libraryLesson("l", "At the bakery")], change);
  pretendWindow({ isPhone: false });
  openAddress(address);
  render(<ContentLibraryScreen />);
  return { ...server, user: userEvent.setup() };
}

describe("new text", () => {
  it.each([
    ["changed", CHANGED, () => ({ ok: false, reason: "invalid-input", message: CHANGED }), CHANGED],
    ["deleted", DELETED, () => ({ ok: false, reason: "not-found", message: DELETED }), DELETED],
    ["there, but the login ended", "login", () => loginEnded, "Your login ended. Copy your new text, then reload the page."],
  ])("Edit lesson, the lesson is %s: the text stays until Reload, and the browser asks first", async (_name, _text, answer, message) => {
    const { user, version } = await openPage("/lessons/l/edit", { "content/updateContent": answer });
    const field = await screen.findByDisplayValue("첫 문장.");
    await user.clear(field);
    await user.type(field, NEW_TEXT);
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(reloads()).toHaveLength(1);
    expect(version.loads).toBe(0);
    expect(screen.getByDisplayValue(NEW_TEXT)).toBeVisible();
    expect(isAsked()).toBe(true);

    await user.click(reloads()[0]!);
    expect(version.loads).toBe(1);
    // The button does not turn the question off.
    expect(isAsked()).toBe(true);
    expect(screen.getByDisplayValue(NEW_TEXT)).toBeVisible();
  });

  it("Add a lesson, the login ended: the same, and no question after a good save", async () => {
    let isLoggedIn = false;
    const { user, version } = await openPage("/library/add/text", {
      "content/createArticleFromPaste": () => (isLoggedIn ? { ok: true, item: libraryLesson("n", "New") } : loginEnded),
    });
    await user.type(await screen.findByRole("textbox", { name: "Korean text" }), NEW_TEXT);
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    await screen.findByText(/^Your login ended/);
    expect(reloads()).toHaveLength(1);
    expect(isAsked()).toBe(true);
    expect(version.loads).toBe(0);

    isLoggedIn = true;
    await user.click(screen.getByRole("button", { name: "Save the text" }));
    await waitFor(() => expect(reloads()).toEqual([]));
    expect(isAsked()).toBe(false);
  });

  it("Edit card, the login ended: the same", async () => {
    openAddress("/review");
    const { answers } = reviewAnswers([reviewCard("c1", "빵", "bread")]);
    const { version } = pretendServer({ ...answers, "review/updateCardDetails": () => loginEnded });
    const user = userEvent.setup();
    render(<ReviewScreen {...reviewCalls()} />);
    await user.click(await screen.findByRole("button", { name: /^Show the meaning/ }));
    await user.click(await screen.findByRole("button", { name: /edit card/i }));
    await user.type(screen.getByLabelText("Meaning"), NEW_TEXT);
    await user.click(screen.getByRole("button", { name: "Save card" }));

    await screen.findByText(/^Your login ended/);
    expect(isAsked()).toBe(true);
    expect(version.loads).toBe(0);
    await user.click(reloads()[0]!);
    expect(version.loads).toBe(1);
    expect(screen.getByLabelText("Meaning")).toHaveValue(`bread${NEW_TEXT}`);
  });
});

describe("something that is gone", () => {
  it("a lesson: Reload, because Try again never helps", async () => {
    await openPage("/lessons/l", { "reading/getReadingSession": () => new Refusal(404, NOT_FOUND) });
    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_FOUND);
    expect(reloads()).toHaveLength(1);
    expect(tryAgain()).toBeNull();
  });

  it("a line, when its English is asked: the same, and what still works stands above the button", async () => {
    const { version } = pretendServer({ "reading/ensureLineEnglish": () => new Refusal(404, NOT_FOUND) });
    // The error as the real page gets it from the server.
    const refusal = await window.sona.reading.ensureLineEnglish("gone").catch((error: Error) => error);
    const { press, reading, user } = await openLesson();
    reading.ensureLineEnglish.mockRejectedValue(refusal);
    await press("English of this line");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(NOT_FOUND);
    expect(alert).toHaveTextContent("The lesson and the voice still work.");
    expect(tryAgain()).toBeNull();
    await user.click(reloads()[0]!);
    expect(version.loads).toBe(1);
  });

  it("a card that is rated: the next card, and no Reload, which would end the round", async () => {
    openAddress("/review");
    const review = reviewAnswers([reviewCard("c1", "빵", "bread"), reviewCard("c2", "물", "water")]);
    const server = pretendServer(review.answers);
    const user = userEvent.setup();
    render(<ReviewScreen {...reviewCalls()} />);
    await user.click(await screen.findByRole("button", { name: /^Show the meaning/ }));
    await screen.findByText("bread");
    review.take("c1");
    server.answers["review/submitRating"] = () => new Refusal(404, "This card is not there any more.");
    await user.click(screen.getByRole("button", { name: /^Good/ }));

    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.getByRole("alert").textContent).toBe("This card is not there any more.");
    expect(reloads()).toEqual([]);
    await act(async () => undefined);
    expect(server.version.loads).toBe(0);
  });
});

describe("the language of the Korean parts", () => {
  it("the rating buttons keep their names, and the Korean half is Korean", async () => {
    const { answers } = reviewAnswers([reviewCard("c1", "빵", "bread")]);
    pretendServer(answers);
    const user = userEvent.setup();
    render(<ReviewScreen {...reviewCalls()} />);
    await user.click(await screen.findByRole("button", { name: /^Show the meaning/ }));
    for (const [english, korean] of [["Again", "다시"], ["Hard", "어려움"], ["Good", "좋음"], ["Easy", "쉬움"]] as const) {
      const button = screen.getByRole("button", { name: `${english} ${korean}` });
      // One name can have only one language, so it cannot be an aria-label.
      expect(button).not.toHaveAttribute("aria-label");
      for (const part of within(button).getAllByText(korean)) {
        expect(part).toHaveAttribute("lang", "ko");
      }
    }
  });

  it("the title in Edit lesson is Korean when it has Korean", async () => {
    const { user } = await openPage("/lessons/l/edit");
    const title = await screen.findByRole("textbox", { name: "Title" });
    expect(title).not.toHaveAttribute("lang");
    await user.type(title, " 빵집");
    expect(title).toHaveAttribute("lang", "ko");
  });
});
