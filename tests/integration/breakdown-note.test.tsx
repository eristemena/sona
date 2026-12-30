// @vitest-environment jsdom

import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { answerOf, AGAIN, BREAK, breakdownOf, HIDE, mainButton, MEANING, note, openCase, table } from "../setup/breakdown-page";
import { GOOD_BREAKDOWNS as GOOD, breakdownCase, type BreakdownCase } from "../setup/breakdowns";
import { endClip } from "../setup/media";
import { createWebSonaApi } from "../../apps/renderer/lib/web-api.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const rowsOf = () => within(table()!).getAllByRole("row").slice(1);
const cellsOf = (row: HTMLElement) => within(row).getAllByRole("cell");
/** Each piece in squares: its letters, with + for a tint. A word starts after a gap. */
const squaresOf = (cell: HTMLElement) =>
  [...cell.querySelectorAll<HTMLElement>("[data-piece]")].map((piece) => {
    const letters = [...piece.children] as HTMLElement[];
    const tinted = letters.filter(({ className }) => className.includes("bg-(--gridlo)")).length;
    expect([0, letters.length]).toContain(tinted);
    return `${tinted ? "+" : ""}${letters.map(({ textContent }) => textContent).join("|")}`;
  });
const rowNamed = (meaning: string) => rowsOf().find((row) => cellsOf(row)[0]!.textContent === meaning)!;
const open = async (one: BreakdownCase) => {
  const page = await openCase(one, { isSaved: true });
  await page.openAll();
  return page;
};
/** An error as the server gives it, with its reason. */
async function reason(status: number, message: string): Promise<Error> {
  vi.stubGlobal("fetch", async () => Response.json({ error: { message } }, { status }));
  const error = await createWebSonaApi().reading.ensureBreakdown("x", "id", false).catch((one: Error) => one);
  vi.unstubAllGlobals();
  return error as Error;
}

describe("the rows", () => {
  it("stand in the order of the meaning, each with its Korean and the reason", async () => {
    await open(GOOD.dinner);
    expect(rowsOf().map((row) => cellsOf(row).map(({ textContent }) => textContent!.trim()))).toEqual([
      ["(Apakah)", "not there", "Suara naik di akhir kalimat."],
      ["(kamu)", "left out", "Sudah jelas dari keadaannya."],
      ["Sudah", expect.stringContaining("었 ending"), "Masuk ke kata kerja, untuk bentuk lampau."],
      ["makan", expect.stringContaining("먹다"), "Kata kerja ada di akhir kalimat."],
      ["malam", expect.stringContaining("저녁"), "Artinya malam dan juga makan malam."],
    ]);
  });

  it("have three columns only below 1200 px, because the note is narrow from there", async () => {
    await open(GOOD.dinner);
    const classes = rowsOf().map((row) => `${row.className} ${cellsOf(row)[0]!.className}`);
    for (const names of classes) {
      expect(names).toContain("tablet:max-desktop:grid ");
      expect(names).not.toMatch(/(^| )tablet:(grid|w-auto|min-w-0)/);
      expect(names).toContain("desktop:min-w-[146px]");
    }
  });

  it("only a word that Claude added has brackets, and it is not red", async () => {
    await open(GOOD.dinner);
    const words = rowsOf().map((row) => cellsOf(row)[0]!);
    expect(words.map((cell) => [cell.textContent!.startsWith("("), cell.className.includes("text-(--soft)")])).toEqual([
      [true, true], [true, true], [false, false], [false, false], [false, false],
    ]);
  });

  it("a particle and an ending have a tint, a word has none", async () => {
    await open(GOOD.wentHome);
    expect(squaresOf(cellsOf(rowNamed("Temannya"))[1]!)).toEqual(["친|구", "+는"]);
    expect(squaresOf(cellsOf(rowNamed("sudah"))[1]!)).toEqual(["+았"]);
    expect(squaresOf(cellsOf(rowNamed("pergi"))[1]!)).toEqual(["가|다"]);
  });

  it("two words, a particle alone, an ending of two words, and one that melts", async () => {
    await open(GOOD.willDo);
    expect(squaresOf(cellsOf(rowNamed("bersih-bersih"))[1]!)).toEqual(["청|소", "+를", "하|다"]);
    cleanup();
    await open(GOOD.onlyWater);
    expect(squaresOf(cellsOf(rowNamed("hanya"))[1]!)).toEqual(["+만"]);
    expect(squaresOf(cellsOf(rowNamed("susu"))[1]!)).toEqual(["우|유"]);
    cleanup();
    await open(GOOD.twoWordForms);
    expect(squaresOf(cellsOf(rowNamed("mau"))[1]!)).toEqual(["+고", "+싶"]);
    cleanup();
    await open(GOOD.warmRoom);
    expect(squaresOf(cellsOf(rowNamed("yang hangat"))[1]!)).toEqual(["따|뜻|한"]);
  });

  it("an English word stands whole in one square, as in the lesson, and is not said as Korean", async () => {
    await open(GOOD.halfEnglish);
    const cell = cellsOf(rowNamed("under the moon"))[1]!;
    expect(squaresOf(cell)).toEqual(["under", "the", "moon"]);
    expect(cell.querySelectorAll("[lang=ko]")).toHaveLength(0);
  });
});

describe("the steps", () => {
  const steps = () =>
    [...note()!.querySelectorAll("ol")].map((list) =>
      [...list.querySelectorAll("li")].map((step) => {
        const added = step.querySelector("[data-new]")?.textContent ?? "";
        const form = step.querySelector("[lang=ko]")!.textContent!;
        expect(form.endsWith(added)).toBe(true);
        return added ? `${form.slice(0, form.length - added.length)}[${added}]` : form;
      }),
    );
  const title = () => within(note()!).queryByRole("heading", { level: 3 })?.textContent ?? null;

  it.each([
    ["one verb", GOOD.dinner, "How the verb is made", [["먹다", "먹", "먹[었]", "먹었[어요]"]]],
    ["a syllable that melts", GOOD.wentHome, "How the verb is made", [["가다", "가", "[갔]", "갔[어요]"]]],
    ["a form of two words", GOOD.willDo, "How the verb is made", [["하다", "하", "[할]", "할[ 거예요]"]]],
    ["an adjective", GOOD.warmRoom, "How the adjective is made", [["좋다", "좋", "좋[아요]"]]],
    [
      "two verbs",
      GOOD.english,
      "How the verbs are made",
      [["닫다", "닫", "닫[고]"], ["나오다", "나오", "나[왔]", "나왔[어요]"]],
    ],
    [
      "both",
      GOOD.twoSentences,
      "How the words are made",
      [["오다", "오", "[와요]"], ["있다", "있", "있[어요]"]],
    ],
  ] as const)("of %s", async (_name, one, name, expected) => {
    await open(one);
    expect(title()).toBe(name);
    expect(steps()).toEqual(expected);
  });

  it("are not there without a verb", async () => {
    await open(
      breakdownCase("우리 집!", "Rumah kami!", {
        words: "우리 집",
        rows: [
          ["Rumah", "word:집", "Rumah ada setelah pemiliknya."],
          ["kami", "word:우리", "Pemilik ada di depan."],
        ],
      }),
    );
    expect(title()).toBeNull();
    expect(note()!.querySelector("ol")).toBeNull();
  });
});

describe("the states", () => {
  it("a saved one opens at once, without a request, and closes again", async () => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.press(MEANING);
    expect(table()).toBeNull();
    expect(mainButton()).toHaveAttribute("aria-expanded", "false");
    await page.tap(BREAK);
    expect(table()).not.toBeNull();
    expect(mainButton()).toHaveAttribute("aria-expanded", "true");
    expect(within(note()!).getByRole("status")).toBeEmptyDOMElement();
    expect(mainButton()).toHaveFocus();
    await page.tap(HIDE);
    expect(table()).toBeNull();
    expect(note()).toHaveTextContent(GOOD.dinner.meaning);
    expect(mainButton()).toHaveFocus();
    expect(page.reading.ensureBreakdown).not.toHaveBeenCalled();
  });

  it("nothing is asked when a lesson, a line or a meaning opens", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.press("Next sentence");
    await page.press(MEANING);
    expect(page.reading.ensureBreakdown).not.toHaveBeenCalled();
  });

  it("waits with the meaning in view, and grey lines after half a second", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    expect(page.reading.ensureBreakdown).toHaveBeenCalledExactlyOnceWith("s1", "id", false);
    expect(mainButton()).toHaveTextContent("Writing...");
    expect(note()).toHaveTextContent(GOOD.dinner.meaning);
    expect(note()).not.toHaveTextContent("Claude breaks down this line.");
    expect(await screen.findByText("Claude breaks down this line.", {}, { timeout: 2000 })).toBeVisible();
    expect(note()).toHaveTextContent("This takes some seconds, only the first time.");
    // Another tap does nothing.
    await page.user.click(mainButton());
    expect(page.asks).toHaveLength(1);

    await page.finish();
    expect(table()).not.toBeNull();
    expect(note()).not.toHaveTextContent("Claude breaks down this line.");
    expect(within(note()!).getByRole("status")).toHaveTextContent("The breakdown is there.");
    expect(mainButton()).toHaveFocus();
    await page.tap(HIDE);
    await page.tap(BREAK);
    expect(within(note()!).getByRole("status")).toBeEmptyDOMElement();
    expect(page.asks).toHaveLength(1);
  });

  it.each([
    [424, "Claude does not answer. Try again later."],
    [424, "Claude could not give a good answer. Try again."],
    [429, "You reached the limit for new AI and audio requests. Try again in 23 minutes."],
  ])("gives the reason (%i, %s), and Try again asks again", async (status, message) => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.stop(await reason(status, message));
    expect(within(note()!).getByRole("alert")).toHaveTextContent(`${message}The meaning, the lesson and the voice still work.`);
    expect(note()).toHaveTextContent(GOOD.dinner.meaning);
    // It never asks again by itself.
    expect(page.asks).toHaveLength(1);

    await page.tap(AGAIN);
    expect(within(note()!).queryByRole("alert")).toBeNull();
    expect(page.asks).toHaveLength(2);
    await page.finish();
    expect(table()).not.toBeNull();
  });

  it("a reason goes away with the note", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.stop(new Error("secret"));
    expect(within(note()!).getByRole("alert")).toHaveTextContent("The breakdown could not be made.");
    await page.press(MEANING);
    await page.press(MEANING);
    expect(within(note()!).queryByRole("alert")).toBeNull();
    expect(mainButton()).toHaveTextContent("Break it down");
    expect(page.asks).toHaveLength(1);
  });

  it("nothing to break down stands there without a tap, and can be made again", async () => {
    const page = await openCase(GOOD.dinner, { breakdowns: ["nothing"] });
    await page.press(MEANING);
    expect(note()).toHaveTextContent("There is nothing to break down here.Claude found nothing in it to explain.");
    expect(within(note()!).queryByRole("button", { name: BREAK })).toBeNull();
    expect(note()).toHaveTextContent("Claude wrote this. It can be wrong.");
    await page.tap("Make it again");
    expect(page.asks).toMatchObject([{ again: true, blockId: "s1" }]);
    await page.finish();
    expect(table()).not.toBeNull();
    expect(note()).toHaveTextContent("Made again");
  });

  it("the focus goes to the button of the meaning when there turns out to be nothing", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.finish({ kind: "nothing", korean: GOOD.dinner.korean, meaning: GOOD.dinner.meaning });
    expect(note()).toHaveTextContent("There is nothing to break down here.");
    expect(within(note()!).getByRole("status")).toHaveTextContent("There is nothing to break down here.");
    expect(screen.getByRole("button", { name: MEANING })).toHaveFocus();
  });

  it("a line that is too long says so at once, and Claude did not write that", async () => {
    const korean = Array.from({ length: 31 }, (_, index) => `낱말${index}`).join(" ");
    const page = await openCase({ ...GOOD.dinner, korean });
    await page.press(MEANING);
    expect(note()).toHaveTextContent("This line is too long to break down.Make two lines of it in Edit lesson.");
    expect(note()).not.toHaveTextContent("Claude wrote this");
    expect(within(note()!).queryByRole("button", { name: /Break|again/ })).toBeNull();
  });

  it("a line without Korean has no button", async () => {
    const page = await openCase({ ...GOOD.dinner, korean: "Oh, no!" }, { english: [] });
    await page.press(MEANING);
    expect(note()).toHaveTextContent("This line has no Korean.");
    expect(within(note()!).queryByRole("button", { name: BREAK })).toBeNull();
  });

  it.each([
    ["was edited or deleted", { kind: "changed" as const }],
    ["has other Korean on the server", { ...answerOf(GOOD.wentHome) }],
  ])("a line that %s asks for a new page, and the meaning stays", async (_name, answer) => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.finish(answer);
    expect(within(note()!).getByRole("alert")).toHaveTextContent("This line was changed. Reload the page.");
    expect(within(note()!).getByRole("button", { name: "Reload" })).toBeEnabled();
    expect(within(note()!).queryByRole("button", { name: AGAIN })).toBeNull();
    expect(note()).toHaveTextContent(GOOD.dinner.meaning);
    expect(table()).toBeNull();
  });

  it("shows the meaning that the answer was made from", async () => {
    const page = await openCase(GOOD.dinner, { english: ["Teks lama."] });
    await page.press(MEANING);
    expect(note()).toHaveTextContent("Teks lama.");
    await page.tap(BREAK);
    await page.finish();
    expect(note()).not.toHaveTextContent("Teks lama.");
    expect(note()!.querySelector(".pen")).toHaveTextContent(GOOD.dinner.meaning);
  });
});

describe("closing", () => {
  it("the next line closes it, and it stays closed when the learner comes back", async () => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.openAll();
    await page.press("Next sentence");
    expect(note()).toBeNull();
    await page.press("Previous sentence");
    expect(note()).toBeNull();
    await page.press(MEANING);
    expect(table()).toBeNull();
    expect(mainButton()).toHaveTextContent("Break it down");
  });

  it.each(["Close the meaning", "저녁"])("%s closes all of it", async (name) => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.openAll();
    await page.tap(name);
    expect(note()).toBeNull();
    await page.press(MEANING);
    expect(table()).toBeNull();
  });

  it("an answer that comes late is kept, and opens nothing", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.press("Next sentence");
    await page.press(MEANING);
    await page.finish();
    expect(table()).toBeNull();
    expect(within(note()!).getByRole("status")).toBeEmptyDOMElement();
    await page.press("Previous sentence");
    expect(note()).toBeNull();
    await page.press(MEANING);
    expect(table()).toBeNull();
    await page.tap(BREAK);
    expect(table()).not.toBeNull();
    expect(page.asks).toHaveLength(1);
  });

  it("who comes back while Claude writes waits for the same answer", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press(MEANING);
    await page.tap(BREAK);
    await page.press("Next sentence");
    await page.press("Previous sentence");
    await page.press(MEANING);
    await page.tap(BREAK);
    expect(mainButton()).toHaveTextContent("Writing...");
    await page.finish();
    expect(table()).not.toBeNull();
    expect(page.asks).toHaveLength(1);
  });
});

describe("make it again", () => {
  const NEW: BreakdownCase = {
    ...GOOD.dinner,
    answer: { ...GOOD.dinner.answer, note: "Ini catatan yang baru." },
  };

  it("keeps the old one until the new one is there, and says so for 4 seconds", async () => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.openAll();
    await page.tap("Make it again");
    expect(page.asks).toMatchObject([{ again: true, blockId: "s1" }]);
    expect(within(note()!).getByRole("button", { name: "Writing..." })).toHaveFocus();
    expect(note()).toHaveTextContent("sering tidak diucapkan");
    // A second tap does nothing.
    await page.tap("Writing...");
    expect(page.asks).toHaveLength(1);

    vi.useFakeTimers();
    await page.finish(answerOf(NEW));
    expect(note()).toHaveTextContent("Ini catatan yang baru.");
    expect(note()).not.toHaveTextContent("sering tidak diucapkan");
    const made = within(note()!).getByRole("button", { name: "Made again" });
    expect(made).toHaveFocus();
    await act(async () => void vi.advanceTimersByTime(3900));
    expect(made).toHaveTextContent("Made again");
    await act(async () => void vi.advanceTimersByTime(200));
    expect(made).toHaveTextContent("Make it again");
  });

  it("gives the reason when there is no new one, and the old one stays", async () => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.openAll();
    await page.tap("Make it again");
    await page.stop(await reason(424, "Claude does not answer. Try again later."));
    expect(within(note()!).getByRole("alert")).toHaveTextContent("Claude does not answer. Try again later.This one stays.");
    expect(note()).toHaveTextContent("sering tidak diucapkan");
    await page.tap("Make it again");
    expect(within(note()!).queryByRole("alert")).toBeNull();
    expect(page.asks).toHaveLength(2);
  });

  it("who goes on finds the new one later, without a message", async () => {
    const page = await openCase(GOOD.dinner, { isSaved: true });
    await page.openAll();
    await page.tap("Make it again");
    await page.press("Next sentence");
    await page.finish(answerOf(NEW));
    await page.press("Previous sentence");
    await page.openAll();
    expect(note()).toHaveTextContent("Ini catatan yang baru.");
    expect(note()).not.toHaveTextContent("Made again");
  });

  it.each([
    [2, "about $0.03"],
    [13, "about $0.04"],
    [30, "about $0.07"],
  ])("a line with %i words has the price %s", async (count, price) => {
    const korean = Array.from({ length: count }, (_, index) => `낱말${index}`).join(" ");
    const page = await openCase({ ...GOOD.dinner, korean }, { breakdowns: ["nothing"] });
    await page.press(MEANING);
    expect(note()).toHaveTextContent(`Make it again${price}`);
  });
});

describe("a line that comes back", () => {
  const { korean, meaning } = GOOD.dinner;
  /** The first line and the last one are equal. */
  const CHORUS = { sentences: [korean, "눈이 와요.", korean], english: [meaning, "Salju turun.", meaning] };
  const NEW: BreakdownCase = { ...GOOD.dinner, answer: { ...GOOD.dinner.answer, note: "Ini catatan yang baru." } };
  const goOn = async (page: Awaited<ReturnType<typeof openCase>>, name = "Next sentence") => {
    await page.press(name);
    await page.press(name);
    await page.press(MEANING);
  };

  it("shows the new one without a request, and only after a tap", async () => {
    const page = await openCase(GOOD.dinner, CHORUS);
    await page.openAll();
    await page.finish();
    expect(table()).not.toBeNull();
    await goOn(page);
    expect(table()).toBeNull();
    expect(mainButton()).toHaveTextContent("Break it down");
    await page.tap(BREAK);
    expect(table()).not.toBeNull();
    expect(page.asks).toHaveLength(1);
  });

  it("has the one that was made again at the other line", async () => {
    const saved = breakdownOf(GOOD.dinner);
    const page = await openCase(GOOD.dinner, { ...CHORUS, breakdowns: [saved, null, saved] });
    await goOn(page);
    await page.tap(BREAK);
    await page.tap("Make it again");
    await page.finish(answerOf(NEW));
    await goOn(page, "Previous sentence");
    await page.tap(BREAK);
    expect(note()).toHaveTextContent("Ini catatan yang baru.");
    expect(note()).not.toHaveTextContent("Made again");
    expect(page.asks).toHaveLength(1);
  });

  it("with another meaning asks for its own", async () => {
    const page = await openCase(GOOD.dinner, { ...CHORUS, english: [meaning, "Salju turun.", "Arti lain."] });
    await page.openAll();
    await page.finish();
    await goOn(page);
    await page.tap(BREAK);
    expect(table()).toBeNull();
    expect(page.asks.map(({ blockId }) => blockId)).toEqual(["s1", "s3"]);
  });

  it("a tap that failed at one line says nothing at the other one", async () => {
    const page = await openCase(GOOD.dinner, CHORUS);
    await page.openAll();
    await page.stop(await reason(424, "Claude does not answer. Try again later."));
    await goOn(page);
    expect(within(note()!).queryByRole("alert")).toBeNull();
    expect(mainButton()).toHaveTextContent("Break it down");
  });
});

describe("a screen reader", () => {
  it("gets a table with titles, the language of each part, and the kind of a piece", async () => {
    await open(GOOD.wentHome);
    expect(within(table()!).getAllByRole("columnheader").map(({ textContent }) => textContent)).toEqual(["Meaning", "Korean", "Why"]);
    const [word, korean, why] = cellsOf(rowNamed("Temannya"));
    expect(word!.querySelector("[lang=id]")).toHaveTextContent("Temannya");
    expect(korean!.querySelector(".sr-only")).toHaveTextContent("친구 는 particle");
    expect(korean!.querySelectorAll("[data-piece][aria-hidden=true]")).toHaveLength(2);
    expect([...why!.querySelectorAll("[lang=ko]")].map(({ textContent }) => textContent)).toEqual(["는"]);
    expect(why!.querySelector("[lang=id]")).toHaveTextContent("는 menandai siapa yang dibicarakan.");
    cleanup();

    await open(GOOD.dinner);
    // English, as the page, and not in the language of the meaning.
    expect(within(table()!).getByText("left out").closest("[lang]")?.getAttribute("lang") ?? "en").toBe("en");
  });

  it("does not hear the whole table when it comes", async () => {
    await open(GOOD.dinner);
    expect(table()!.closest("[aria-live], [role=status], [role=alert]")).toBeNull();
    expect(note()!.querySelector("[aria-live]")).toHaveTextContent(GOOD.dinner.meaning);
  });

  it("gets English words without another language", async () => {
    await open(GOOD.english);
    expect(cellsOf(rowNamed("closed"))[0]!.querySelector("[lang]")).toBeNull();
    expect(note()).toHaveTextContent("The past is only in the last verb.");
  });
});

describe("the voice", () => {
  it("waits at the end of the line, also while Claude writes", async () => {
    const page = await openCase(GOOD.dinner);
    await page.press("Play");
    await page.press(MEANING);
    await page.tap(BREAK);
    expect(note()).toHaveTextContent("The voice stops after this line.");
    await endClip(page.audio);
    expect(page.current()).toBe("s1");
    expect(note()).toHaveTextContent("The voice waits here. Play goes on to the next line.");
    await page.finish();
    expect(table()).not.toBeNull();
    await page.press("Play");
    expect(page.current()).toBe("s2");
    expect(note()).toBeNull();
  });
});

it("the breakdown in a test is what the server would save", () => {
  expect(breakdownOf(GOOD.dinner).rows).toHaveLength(5);
});
