// @vitest-environment jsdom

import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forgetLines } from "../../apps/renderer/lib/lesson-lines.js";
import { LESSONS, linesAnswer, session, shownLines } from "../setup/found-lines.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { address, arrow, back, openWholeSona, settle } from "../setup/whole-sona.js";

beforeEach(forgetLines);
afterEach(() => {
  cleanup();
  endPretendServer();
});

const answer = (token: string, more = {}) => ({
  canonicalForm: token, surface: token, meaning: `meaning of ${token}`, romanization: "", pattern: "noun", register: "Polite",
  sentenceTranslation: "The sentence.", grammarExplanation: null, wordType: null, cacheState: "fresh", modelId: "m", ...more,
});
const NOUN = (basicForm: string) => ({ wordType: { kind: "noun", basicForm, meaning: null } });
const VERB = (basicForm: string) => ({ wordType: { kind: "verb", basicForm, meaning: null } });

async function open(from: string, change: Record<string, (input: any) => unknown> = {}, options = {}) {
  const sona = await openWholeSona(from, {
    lessons: LESSONS,
    change: {
      "content/listLines": () => linesAnswer(),
      "reading/getReadingSession": ({ contentItemId }: { contentItemId: string }) => session(contentItemId),
      "reading/lookupWord": ({ token }: { token: string }) => answer(token),
      "reading/ensureWordType": () => null,
      "reading/getWordStudyStatus": () => ({ eligibility: "eligible", reviewCardId: null }),
      ...change,
    },
    ...options,
  });
  const text = () => screen.getByRole("group", { name: "Lesson text" });
  await waitFor(() => expect(text()).not.toBeEmptyDOMElement());
  // The lesson does not wait for the lines.
  expect(sona.asked("content/listLines")).toHaveLength(0);
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  return {
    ...sona,
    async word(name: string) {
      await sona.user.click(within(text()).getAllByRole("button", { name })[0]!);
      await waitFor(() => expect(screen.queryByText("Looking it up")).toBeNull());
      await settle();
    },
  };
}
const button = () => screen.queryByRole("button", { name: /^In \d+ other lines?$/ });

describe("In 5 other lines", () => {
  it("opens the results of the basic form, and Back two times is the lesson at that line, and then the page before", async () => {
    const sona = await open("/lessons/3", { "reading/lookupWord": () => answer("우산도", NOUN("우산")) });
    await sona.word("우산도");
    // 7 lines have it, and one of them is this one.
    expect(button()).toHaveTextContent("In 6 other lines");
    await sona.user.click(button()!);
    await settle();
    expect(address()).toBe("/library");
    expect(await screen.findByRole("textbox", { name: "Search library" })).toHaveValue("우산");
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    expect(screen.getByRole("textbox", { name: "Search library" })).not.toHaveFocus();

    await sona.user.click(screen.getByRole("link", { name: /제\s*우산\s*못/ }));
    await settle();
    expect(address()).toBe("/lessons/2?line=1");
    expect(await arrow()).toHaveTextContent("Library");
    await sona.user.click(await arrow());
    await settle();
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    await back();
    expect(address()).toBe("/lessons/3?line=1");
    await back();
    expect(address()).toBe("/settings");
    expect(JSON.stringify(sona.asked("content/listLines"))).not.toMatch(/우산/);
  });

  it.each([
    ["/lessons/3", "먹었어요", VERB("먹다"), "먹다"],
    ["/lessons/3", "먹었어요", {}, "먹었어요"],
    ["/lessons/2", "우산", {}, "우산"],
    ["/lessons/1", "우산은", {}, "우산은"],
  ])("in %s, %s has the number of the page that opens", async (from, token, more, typed) => {
    const sona = await open(from, { "reading/lookupWord": () => answer(token, more) });
    await sona.word(token);
    const count = Number(button()!.textContent!.match(/\d+/)![0]);
    await sona.user.click(button()!);
    expect(await screen.findByRole("textbox", { name: "Search library" })).toHaveValue(typed);
    await waitFor(() => expect(shownLines().title).toMatch(new RegExp(`^${count + 1} lines? with`)));
  });

  it("is not there for no other line, or without the lines, and says no error", async () => {
    let sona = await open("/lessons/3");
    await sona.word("물을");
    expect(button()).toBeNull();
    sona.unmount();
    endPretendServer();
    forgetLines();

    sona = await open("/lessons/3", { "content/listLines": () => new TypeError("no network") });
    await sona.word("우산도");
    expect(button()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens no keyboard on a phone", async () => {
    const sona = await open("/lessons/3", {}, { isPhone: true });
    await sona.word("우산도");
    await sona.user.click(button()!);
    await settle();
    expect(await screen.findByRole("textbox", { name: "Search library" })).not.toHaveFocus();
  });

  it("says 1 other line, and also stands there when Claude has no answer", async () => {
    const sona = await open("/lessons/4", {
      "reading/lookupWord": ({ token }) => answer(token, { modelId: null, sentenceTranslation: "Claude does not answer." }),
    });
    await sona.word("고양이가");
    expect(button()).toHaveTextContent("In 1 other line");
  });

  it("keeps its number while the note is open, and the word is known the next time", async () => {
    let give!: (type: unknown) => void;
    const lines = { "cat:4": ["고양이가 자요."], "rain:3": ["우산도 없이 갔어요.", "저기 걸어요."], "talk:2": ["저는 걸었어요."], "song:1": ["길을 걷다"] };
    const sona = await open("/lessons/3", {
      "content/listLines": () => linesAnswer(lines),
      "reading/getReadingSession": ({ contentItemId: id }) => ({
        ...session(id),
        blocks: session(id).blocks.slice(0, 2).map((block, index) => ({
          ...block,
          korean: lines["rain:3"][index],
          tokens: lines["rain:3"][index]!.match(/[가-힣]+/g)!.map((surface, at) => ({ index: at, surface })),
        })),
      }),
      "reading/lookupWord": ({ token }) => ({ ...answer(token), wordType: undefined }),
      "reading/ensureWordType": () => new Promise((resolve) => (give = resolve)),
    });
    await sona.word("걸어요");
    const first = button()?.textContent;
    await act(async () => give({ kind: "verb", basicForm: "걷다", meaning: null }));
    await settle();
    expect(button()?.textContent).toBe(first);
    await sona.user.click(screen.getByRole("button", { name: "Close word note" }));
    sona.answers["reading/lookupWord"] = ({ token }: any) => answer(token, VERB("걷다"));
    await sona.word("걸어요");
    expect(button()).toHaveTextContent("In 2 other lines");
  });
});
