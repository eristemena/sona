// @vitest-environment jsdom

import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forgetLines } from "../../apps/renderer/lib/lesson-lines.js";
import { count, LESSONS, linesAnswer, nameRows, session, shownLines, spoken } from "../setup/found-lines.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { address, back, forward, openWholeSona, settle } from "../setup/whole-sona.js";

beforeEach(forgetLines);
afterEach(() => {
  cleanup();
  endPretendServer();
});

const open = (from: string | null = "/library") =>
  openWholeSona(from, {
    lessons: LESSONS,
    change: {
      "content/listLines": () => linesAnswer(),
      "reading/getReadingSession": ({ contentItemId }: { contentItemId: string }) => session(contentItemId),
    },
  });
const field = () => screen.findByRole("textbox", { name: "Search library" });
async function search(text: string, from = "/library") {
  const sona = await open(from);
  await sona.user.type(await field(), `${text}{Enter}`);
  await waitFor(() => expect(shownLines().title).toBeTruthy());
  return sona;
}
const line = (korean: string) => screen.findByRole("link", { name: (name) => name.replace(/\s/g, "").includes(korean.replace(/\s/g, "")) });

describe("the results", () => {
  it("has the lessons by name first, and then the lines under their lesson", async () => {
    await search("우산");
    expect(count()).toBe("3 of 5 lessons");
    expect(nameRows()).toEqual(["냉장고 속 우산 - Team Dubu"]);
    expect(document.querySelector("a[title] [data-found]")).toHaveTextContent("우산");
    expect(shownLines()).toEqual({
      title: "7 lines with 우산",
      groups: [
        {
          name: "냉장고 속 우산 - Team Dubu",
          kind: "Song, 초급",
          lines: ["Line 2 우산이 있어요", "Line 3 우산을 여기에 넣었어요", "Line 4 우산은 차가워요 2 times in this lesson"],
          marks: ["우산", "우산", "우산"],
          button: "2 more lines",
        },
        {
          name: "Small talk",
          kind: "Generated, 초급",
          lines: ["Line 1 제 우산 못 봤어요? Have you not seen my umbrella?"],
          marks: ["우산"],
          button: null,
        },
        { name: "Rain in my shoes", kind: "Article, 초급", lines: ["Line 1 우산도 없이 갔어요."], marks: ["우산"], button: null },
      ],
    });
    expect(spoken()).toBe("3 of 5 lessons, 7 lines with 우산");
    expect(document.querySelector("[data-count] [lang=ko]")).toHaveTextContent("우산");
  });

  it("is the same page for 우산이", async () => {
    await search("우산이");
    expect(nameRows()).toEqual(["냉장고 속 우산 - Team Dubu"]);
    expect(shownLines().title).toBe("7 lines with 우산");
  });

  it("says the basic form, and shows exactly four lines without a button", async () => {
    await search("먹었어요");
    const { groups, title } = shownLines();
    expect(title).toBe("6 lines with 먹다");
    expect(groups.map(({ button, lines }) => [lines.length, button])).toEqual([[2, null], [4, null]]);
    expect(groups[1]!.marks).toEqual(["먹었어요", "먹으면", "먹었지만", "먹어요"]);
    expect(nameRows()).toEqual([]);
    expect(count()).toBe("2 of 5 lessons");
  });

  it("says when a lesson with the same name was added", async () => {
    await search("고양이");
    expect(shownLines().title).toBe("2 lines with 고양이");
    expect(shownLines().groups.map(({ kind }) => kind)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Article, 초급, added 1 January/), expect.stringMatching(/^Subtitle, 초급, added 10 February/)]),
    );
  });

  it("still finds a source, without a mark", async () => {
    const sona = await open();
    await sona.user.type(await field(), "podcast{Enter}");
    await waitFor(() => expect(count()).toBe("1 of 5 lessons"));
    expect(nameRows()).toEqual(["A quiet street"]);
    expect(document.querySelector("[data-found]")).toBeNull();
    expect(shownLines().title).toBeUndefined();
    expect(spoken()).toBe("1 of 5 lessons");
  });

  it("follows the tab and the order of the list", async () => {
    const sona = await search("우산");
    await sona.press("Songs");
    expect(shownLines()).toMatchObject({ title: "5 lines with 우산", groups: [{ name: "냉장고 속 우산 - Team Dubu" }] });
    expect(count()).toBe("1 of 5 lessons");
    await sona.press("Articles");
    expect(shownLines().groups.map(({ name }) => name)).toEqual(["Rain in my shoes"]);
    await sona.press("All");
    await sona.user.selectOptions(screen.getByRole("combobox", { name: "Sort library" }), "title-asc");
    await waitFor(() => expect(shownLines().groups.map(({ name }) => name)[0]).toBe("Rain in my shoes"));
  });
});

describe("the rows", () => {
  it("are links to the line, and the name to the saved place", async () => {
    await search("우산");
    expect(await line("제 우산 못")).toHaveAttribute("href", "/lessons/2?line=1");
    expect(screen.getByRole("heading", { level: 3, name: "Small talk" }).querySelector("a")).toHaveAttribute("href", "/lessons/2");
    expect((await line("제 우산 못")).querySelector("[lang=ko]")).toHaveTextContent("제 우산 못 봤어요?");
  });

  it("show all after the button, with the focus on the first new one, also after Back, Forward and a refresh", async () => {
    const sona = await search("우산");
    await sona.press("2 more lines");
    const allOpen = () => expect(shownLines().groups[0]).toMatchObject({ button: null, lines: { length: 5 } });
    allOpen();
    expect(await line("내 우산")).toHaveFocus();
    await sona.menu("Settings");
    await back();
    await waitFor(allOpen);
    await back();
    await forward();
    await waitFor(allOpen);
    sona.unmount();
    await open(null);
    await waitFor(allOpen);
    // Another search starts closed again.
    await sona.user.clear(await field());
    await sona.user.type(await field(), "우산을{Enter}");
    await waitFor(() => expect(shownLines().groups[0]?.button).toBe("2 more lines"));
  });

  it("get the focus again after Back", async () => {
    const sona = await search("우산");
    await sona.press("2 more lines");
    await sona.user.click(await line("우산만 있어요"));
    await settle();
    expect(address()).toBe("/lessons/1?line=8");
    await back();
    await settle();
    expect(await field()).toHaveValue("우산");
    expect(shownLines().groups[0]!.lines).toHaveLength(5);
    await waitFor(async () => expect(await line("우산만 있어요")).toHaveFocus());

    // The next lesson was opened by its name, and then the name gets it.
    await sona.user.click(screen.getByRole("heading", { level: 3, name: "Small talk" }).querySelector("a")!);
    await settle();
    await back();
    await waitFor(() => expect(screen.getByRole("heading", { level: 3, name: "Small talk" }).querySelector("a")).toHaveFocus());
    await sona.open("냉장고 속 우산 - Team Dubu");
    await back();
    await waitFor(() => expect(document.activeElement).toHaveAttribute("title", "냉장고 속 우산 - Team Dubu"));
  });

  it("stay at the same place, also when the lines come late", async () => {
    const sona = await search("우산");
    const main = screen.getByRole("main");
    main.scrollTop = 700;
    await sona.user.click(await line("제 우산 못"));
    await settle();
    forgetLines();
    let answer!: () => void;
    sona.answers["content/listLines"] = () => new Promise((resolve) => (answer = () => resolve(linesAnswer())));
    await back();
    await settle();
    expect(screen.getByRole("main").scrollTop).toBe(0);
    answer();
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    expect(screen.getByRole("main").scrollTop).toBe(700);
  });
});

it("the word is in no address and in no request", async () => {
  const sona = await search("우산이");
  await sona.user.click(await line("제 우산 못"));
  await settle();
  await back();
  expect(JSON.stringify(sona.requests)).not.toMatch(/우산/);
  expect(sona.asked("content/listLines").map(({ input }) => input)).toEqual([{ language: "chosen" }, { language: "chosen" }]);
});
