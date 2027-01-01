// @vitest-environment jsdom

import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openAddress } from "../setup/address.js";
import { endAway, wait } from "../setup/away.js";
import { openBuild } from "../setup/build-page.js";
import { openListen } from "../setup/listen-page.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { address, arrow, arrowSays, back, forward, isAt, openWholeSona, settle, type WholeSona } from "../setup/whole-sona.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const leave = async ({ user }: WholeSona) => {
  await user.click(await arrow());
  await settle();
};
const PARK = "/lessons/1";

/** To the end page of a round with one card. */
async function finishRound(sona: WholeSona) {
  await screen.findByRole("heading", { name: "빵" });
  await sona.press(/^Show the meaning/);
  await screen.findByText("meaning 0");
  await sona.user.keyboard("3");
  await screen.findByText("One word done.");
}
type Case = [name: string, from: string, cards: number, lesson: string, word: string, place: string, open: (sona: WholeSona) => Promise<void>];
const CASES: Case[] = [
  ["Today", "/", 0, "/lessons/l", "Today", "/", async (sona) => sona.press(/^Continue/)],
  ["the Library", "/library", 1, PARK, "Library", "/library", async (sona) => sona.open("In the park")],
  ["the Library with a filter", "/library?show=articles", 1, PARK, "Library", "/library?show=articles", async (sona) => sona.open("In the park")],
  [
    "the end of a round from Today", "/", 1, "/lessons/l", "Today", "/",
    async (sona) => {
      await sona.press(/^Show the meaning/);
      await screen.findByText("meaning 0");
      await sona.user.keyboard("3");
      await sona.press("Read from sentence 7");
    },
  ],
  [
    "the end of a round that was opened by its address", "/review", 1, "/lessons/l", "Today", "/",
    async (sona) => {
      await finishRound(sona);
      await sona.press("Read from sentence 7");
    },
  ],
];

describe.each(CASES)("a lesson from %s", (_, from, cards, lesson, word, place, open) => {
  const start = async () => {
    const sona = await openWholeSona(from, { cards });
    await open(sona);
    await isAt(lesson);
    return sona;
  };

  it("has its word, and the arrow and Back open the same page", async () => {
    const sona = await start();
    await arrowSays(word);
    await leave(sona);
    expect(address()).toBe(place);
    // Not the lesson, and not the round.
    await back();
    expect(address()).toBe("/settings");
  });

  it("Back opens the page of the arrow", async () => {
    await start();
    await back();
    expect(address()).toBe(place);
    await back();
    expect(address()).toBe("/settings");
  });

  it("keeps its word after Edit and back, and after Back and Forward", async () => {
    const sona = await start();
    await sona.press("Edit");
    await isAt(`${lesson}/edit`);
    await sona.press("Stop editing");
    await isAt(lesson);
    await arrowSays(word);

    await back();
    await forward();
    expect(address()).toBe(lesson);
    await arrowSays(word);
    await leave(sona);
    expect(address()).toBe(place);
  });

  it("two quick taps on the arrow leave only one page", async () => {
    await start();
    const link = await arrow();
    act(() => {
      link.click();
      link.click();
    });
    await settle();
    expect(address()).toBe(place);
  });
});

describe("a lesson that was opened by its address", () => {
  it("the Library takes its place", async () => {
    const sona = await openWholeSona(PARK);
    await screen.findByText("2 of 3");
    await arrowSays("Library");
    await leave(sona);
    expect(address()).toBe("/library");
    await back();
    expect(address()).toBe("/settings");
  });

  it("while it loads, and when it cannot load, the way back is the same", async () => {
    const sona = await openWholeSona("/", { cards: 0, change: { "content/listLibraryItems": () => new Error("stopped"), "reading/getReadingSession": () => new Error("stopped") } });
    await sona.press(/^Continue/);
    await isAt("/lessons/l");
    await arrowSays("Today");
    await leave(sona);
    expect(address()).toBe("/");
  });
});

it("three lessons from the Library leave nothing behind", async () => {
  const sona = await openWholeSona("/library");
  const length = window.history.length;
  for (const title of ["In the park", "At the bakery", "Rain in spring"]) {
    await sona.open(title);
    await leave(sona);
    expect(address()).toBe("/library");
  }
  expect(window.history.length).toBe(length + 1);
  await back();
  expect(address()).toBe("/settings");
});

describe("a lesson from a line of an exercise", () => {
  afterEach(() => {
    cleanup();
    endAway();
    vi.restoreAllMocks();
  });
  const listen = async () => {
    const page = await openListen();
    await page.hearFirst();
    return page;
  };

  it.each([
    ["Listen and build", "/listen", listen],
    ["Build from meaning", "/build", openBuild],
  ] as const)("%s", async (word, place, open) => {
    openAddress("/settings");
    const page = await open();
    await page.press("Show the line");
    await wait(500);
    for (const leaves of [async () => page.user.click(await arrow()), async () => act(async () => window.history.back())]) {
      await page.user.click(screen.getByRole("link", { name: "At the bakery" }));
      await wait(50);
      expect(address()).toBe("/lessons/1");
      await arrowSays(word);
      await leaves();
      await wait(50);
      expect(address()).toBe(place);
      // The server knows the line, and the page asks for it.
      expect(page.asked(`${place.slice(1)}/getRound`).length).toBeGreaterThan(1);
      if (!screen.queryByRole("link", { name: "At the bakery" })) {
        break;
      }
    }
    await act(async () => window.history.back());
    await wait(50);
    expect(address()).toBe("/settings");
  });
});

describe("Add a lesson", () => {
  const paste = async (sona: WholeSona) => {
    await sona.user.type(await screen.findByRole("textbox", { name: "Korean text" }), "글");
    await sona.press("Save the text");
    await isAt("/lessons/9");
  };
  /** Before the first lesson and the first card. */
  const emptyToday = () => ({
    generatedAt: 1,
    dueCount: 0,
    roundSize: 5,
    firstCard: null,
    lesson: null,
    recentVocabulary: [],
    studyDays: { today: "2026-12-26", thisMonth: [], last: null, total: 0 },
  });

  describe.each([false, true])("on a phone: %s", (isPhone) => {
    it.each([
      ["/library", "Library"],
      ["/library?show=articles", "Library"],
      ["/", "Today"],
    ])("from %s: the arrow and Back both open it", async (from, word) => {
      const sona = await openWholeSona(from, { isPhone, change: { "shell/getHomeDashboard": emptyToday } });
      await sona.press(/^Add (a|your first) lesson$/);
      await isAt("/library/add");
      await arrowSays(word);
      await leave(sona);
      expect(address()).toBe(from);
      await back();
      expect(address()).toBe("/settings");
    });

    it("a saved lesson takes the place of the form and of the ways", async () => {
      const sona = await openWholeSona("/library", { isPhone });
      await sona.press("Add a lesson");
      await sona.press(/Paste Korean text/);
      await paste(sona);
      await arrowSays("Library");
      await back();
      expect(address()).toBe("/library");
      await back();
      expect(address()).toBe("/settings");
    });

    it("from the end of a round it says Today, and so does the new lesson", async () => {
      const words = Array.from({ length: 6 }, (_, index) => ({ reviewCardId: `w${index}`, word: "빵", meaning: null, lastRating: "good" }));
      const sona = await openWholeSona("/review", { isPhone, change: { "content/getCardWords": () => ({ language: "en", nextRoundSize: 0, words }) } });
      await finishRound(sona);
      const button = await screen.findByRole("button", { name: "Make a lesson from these words" });
      // The cards are gone by the time that the form opens.
      sona.answers["content/getCardWords"] = () => ({ language: "en", nextRoundSize: 0, words: [] });
      await sona.user.click(button);
      await isAt("/library/add/cards");
      await arrowSays("Today");
      if (isPhone) {
        await sona.press("Open the Library");
        expect(address()).toBe("/library");
      } else {
        await sona.press(/Paste Korean text/);
        await paste(sona);
        await arrowSays("Today");
      }
      await back();
      expect(address()).toBe("/");
      await back();
      expect(address()).toBe("/settings");
    });

    it("'Open the Library' leaves the form as the arrow does", async () => {
      const sona = await openWholeSona("/library?show=articles", { isPhone });
      await sona.press("Add a lesson");
      await sona.press(/From your cards/);
      await sona.press("Open the Library");
      expect(address()).toBe("/library?show=articles");
      await back();
      expect(address()).toBe("/settings");
    });
  });

  it("on a phone, the arrow of a form goes to the ways only when they are the page before", async () => {
    const sona = await openWholeSona("/library", { isPhone: true });
    await sona.press("Add a lesson");
    await sona.press(/Paste Korean text/);
    await arrowSays("Add a lesson");
    await leave(sona);
    expect(address()).toBe("/library/add");
    await arrowSays("Library");
    await leave(sona);
    expect(address()).toBe("/library");
  });

  it("on a phone, a form that was opened by its address says Library", async () => {
    const sona = await openWholeSona("/library/add/text", { isPhone: true });
    await arrowSays("Library");
    await paste(sona);
    await arrowSays("Library");
    await back();
    expect(address()).toBe("/settings");
  });

  it("'Paste a song' on a phone: the ways are before it, and both go away after saving", async () => {
    const sona = await openWholeSona("/library?show=songs", { isPhone: true });
    await sona.press("Paste a song");
    await isAt("/library/add/song");
    await arrowSays("Add a lesson");
    await sona.user.type(await screen.findByRole("textbox", { name: "Song text" }), "글");
    await sona.press("Save the song");
    await isAt("/lessons/9");
    await back();
    expect(address()).toBe("/library?show=songs");
  });

  it("the phone was on its side: the wide form still has the ways before it, and they go away too", async () => {
    const sona = await openWholeSona("/library", { isPhone: true });
    await sona.press("Add a lesson");
    await sona.press(/Paste Korean text/);
    sona.unmount();
    endPretendServer();
    const wide = await openWholeSona(null);
    await arrowSays("Library");
    await paste(wide);
    await back();
    expect(address()).toBe("/library");
  });

  it("new text: the arrow asks, 'Keep writing' changes nothing, and 'Leave' leaves", async () => {
    const sona = await openWholeSona("/library");
    await sona.press("Add a lesson");
    await sona.user.type(await screen.findByRole("textbox", { name: "What should it be about?" }), "subway");
    await leave(sona);
    await sona.press("Keep writing");
    expect(address()).toBe("/library/add");
    await leave(sona);
    await sona.press("Leave");
    expect(address()).toBe("/library");
    expect(screen.queryByRole("dialog")).toBeNull();
    await back();
    expect(address()).toBe("/settings");
  });
});

describe("pages that are never a page to come back to", () => {
  it.each([
    ["Open Today", "/"],
    ["Library", "/library"],
  ])("a wrong address, then %s", async (name, place) => {
    const sona = await openWholeSona("/lessen");
    await (name === "Library" ? sona.menu(name) : sona.press(name, "link"));
    expect(address()).toBe(place);
    await back();
    expect(address()).toBe("/settings");
  });

  it.each(["/lessons/12", "/lessons/12/edit"])("%s is gone, then 'Open the Library'", async (from) => {
    const sona = await openWholeSona(from);
    await sona.press("Open the Library", "link");
    expect(address()).toBe("/library");
    await back();
    expect(address()).toBe("/settings");
  });

  it("a lesson from Today that is gone: the arrow says Today, and the Library takes its place", async () => {
    const sona = await openWholeSona("/", { cards: 0, lessons: [] });
    await sona.press(/^Continue/);
    await screen.findByRole("heading", { name: "This lesson is not in your Library" });
    await arrowSays("Today");
    await sona.press("Open the Library", "link");
    expect(address()).toBe("/library");
    await back();
    expect(address()).toBe("/");
  });
});

it("the menu at the end of a round that was opened by its address has Today behind it", async () => {
  const sona = await openWholeSona("/review");
  await finishRound(sona);
  await sona.menu("Settings");
  expect(address()).toBe("/settings");
  await back();
  expect(address()).toBe("/");
  await waitFor(() => expect(screen.queryByText("One word done.")).toBeNull());
});

describe("Today after a lesson", () => {
  const continues = () => screen.findByRole("button", { name: /^(Continue|Read again)$/ });

  it.each(["the arrow", "Back"])("with %s, the focus is on its button", async (name) => {
    const sona = await openWholeSona("/");
    await sona.user.click(await continues());
    await settle();
    await (name === "Back" ? back() : leave(sona));
    await waitFor(async () => expect(await continues()).toHaveFocus());
  });

  it("does not take the focus from something else, and other pages do not move it", async () => {
    const sona = await openWholeSona("/");
    await sona.user.click(await continues());
    await settle();
    let answer = () => {};
    const today = sona.answers["shell/getHomeDashboard"]!;
    sona.answers["shell/getHomeDashboard"] = () => new Promise((resolve) => (answer = () => resolve(today({}))));
    await back();
    const settings = screen.getByRole("link", { name: "Settings" });
    settings.focus();
    await act(async () => answer());
    await continues();
    expect(settings).toHaveFocus();

    sona.answers["shell/getHomeDashboard"] = today;
    await sona.menu("Settings");
    (document.activeElement as HTMLElement).blur();
    await back();
    await continues();
    await settle();
    expect(document.body).toHaveFocus();
  });
});
