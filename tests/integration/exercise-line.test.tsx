// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PieceButtons } from "../../apps/renderer/components/exercise/piece-buttons.js";
import { startPieces } from "../../apps/renderer/lib/exercise-pieces.js";
import { endAway, wait } from "../setup/away.js";
import { exerciseOf, FIVE, lineToBuild, openBuild, roundToBuild, UMBRELLA } from "../setup/build-page.js";
import { exerciseCase, GOOD_EXERCISES, withoutParticles } from "../setup/exercises.js";
import { endPretendServer } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const PUT = "Build this line in Korean.";
const DIFFER = "The underlined parts differ.";
const MAY = "Your line may be right too. Sona cannot tell.";
const UNREACHABLE = "Sona cannot reach the server. Check that it is running.";
const PARTICLES = "Particles, each one after a word. One is extra.";
const one = { cases: [UMBRELLA] };
const DOOR = FIVE[1]!;
const group = (name: string) => screen.getByRole("group", { name });
const texts = (element: HTMLElement) => within(element).getAllByRole("button").map((button) => button.dataset.word ?? button.dataset.form);

describe("the pieces", () => {
  it("has the meaning, the words, the particles, three forms, and only the verb on the paper", async () => {
    const page = await openBuild(one);
    expect(screen.getByText(UMBRELLA.meaning).closest(".pen")).not.toBeNull();
    expect(page.message()).toBe(PUT);
    expect(texts(group("Words"))).toEqual(["우산", "역", "어제"]);
    expect(texts(group(PARTICLES))).toEqual(["에", "에서", "을"]);
    expect(texts(group("The verb 사다, in one of three forms"))).toEqual(["살 거예요", "샀어요", "사고 싶어요"]);
    expect(page.placed()).toEqual([]);
    expect(document.querySelector("[data-verb]")).toHaveTextContent("사다");
    expect(document.querySelector("button[data-verb]")).toBeNull();
    expect(page.voice()).toBeNull();
    expect(document.title).toContain("Build from meaning");
  });

  it("says above each row what it is", async () => {
    await openBuild(one);
    for (const name of ["Words", PARTICLES, "The verb 사다, in one of three forms"]) {
      const label = group(name).previousElementSibling!;
      expect(label).toHaveTextContent(name);
      // The row has the same name, so a screen reader hears it once.
      expect(label).toHaveAttribute("aria-hidden", "true");
    }
  });

  it.each([
    ["above the rows", 1, ["사다", ["샀어요", "사고 싶어요", "살 거예요"]]],
    ["behind the rows when the forms need two rows", 0, ["이야기하다", ["이야기했어요", "이야기하고 싶어요", "이야기할 수 있어요"]]],
  ] as const)("has the labels on a normal phone %s", (_, above, [basicForm, forms]) => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 640px)", addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const line = { ...lineToBuild(UMBRELLA), basicForm, forms: [...forms] };
    render(<PieceButtons form={null} line={line} onChoose={vi.fn()} onPlace={vi.fn()} pieces={startPieces(line)} width={334} />);
    const verb = `The verb ${basicForm}, in one of three forms`;
    for (const [name, short] of [["Words", "Words"], [PARTICLES, "Particles, one extra"], [verb, verb]] as const) {
      const row = group(name);
      expect(row.parentElement!.querySelectorAll("p")).toHaveLength(above);
      const behind = row.lastElementChild!;
      expect(behind).toHaveTextContent(short);
      // In a high window only one of the two is there.
      expect(behind.classList.contains("roomy:hidden")).toBe(above === 1);
    }
  });

  it("goes to the red line, also after a tap on an empty square", async () => {
    const page = await openBuild(one);
    await page.tap("어제", "역", "우산", "을");
    expect(page.placed()).toEqual(["어제", "역", "우산", "을"]);
    // One empty square after each word, and one before the verb.
    expect(page.gaps()).toHaveLength(3);
    await page.user.click(page.gaps()[1]!);
    await page.tap("에서");
    expect(page.placed()).toEqual(["어제", "역", "에서", "우산", "을"]);
  });

  it("leaves its place empty, comes back with a tap, and the red line stands there", async () => {
    const page = await openBuild(one);
    const places = () => [...document.querySelectorAll<HTMLElement>("[data-tray]")].map(({ dataset }) => dataset.word);
    const before = places();
    await page.tap("어제", "역", "우산");
    expect(places()).toEqual(before);
    expect(page.tray().map(({ dataset }) => dataset.word)).toEqual(["에", "에서", "을"]);
    await page.press(/^역/);
    expect(page.placed()).toEqual(["어제", "우산"]);
    await page.tap("을");
    expect(page.placed()).toEqual(["어제", "을", "우산"]);
  });

  it("has the chosen form on the paper, changes it, and takes it back", async () => {
    const page = await openBuild(one);
    const verb = () => document.querySelector<HTMLElement>("[data-verb]")!;
    await page.choose("살 거예요");
    expect(verb().dataset.verb).toBe("살 거예요");
    await page.choose("샀어요");
    expect(verb().dataset.verb).toBe("샀어요");
    expect(screen.getAllByRole("button", { pressed: true }).map(({ dataset }) => dataset.form)).toEqual(["샀어요"]);
    await page.user.click(verb());
    expect(verb().dataset.verb).toBe("사다");
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("has no text above the paper on a low phone, but still says it", async () => {
    await openBuild({ ...one, isLow: true, isPhone: true });
    expect(screen.getByText(PUT).closest("[role=status]")).toHaveClass("low:sr-only");
  });
});

describe("Check", () => {
  it("waits for one piece and one form, and never for a number of pieces", async () => {
    const page = await openBuild(one);
    expect(page.main()).toHaveAccessibleName(/^Check/);
    const isGrey = () => page.main().getAttribute("aria-disabled") === "true";
    await page.check();
    await page.tap("우산");
    expect(isGrey()).toBe(true);
    await page.check();
    await page.press(/^우산/);
    await page.choose("샀어요");
    expect(isGrey()).toBe(true);
    await page.check();
    expect(page.asked("build/check")).toHaveLength(0);
    await page.tap("우산");
    expect(isGrey()).toBe(false);
    await page.check();
    expect(page.asked("build/check").map(({ input }) => input)).toEqual([
      { round: roundToBuild(one.cases).id, id: lineToBuild(UMBRELLA).id, pieces: [{ kind: "word", text: "우산" }], form: "샀어요" },
    ]);
  });

  it("asks one time for two fast taps, and the second one does not skip the line", async () => {
    const page = await openBuild();
    await page.build(UMBRELLA);
    await page.user.dblClick(page.main());
    await page.user.click(page.main());
    expect(page.asked("build/check")).toHaveLength(1);
    expect(screen.getByText("line 1 of 5")).toBeInTheDocument();
    await wait(500);
    await page.check();
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
  });

  it("the same line: one line, without a mark", async () => {
    const page = await openBuild(one);
    await page.build(UMBRELLA);
    await page.check();
    expect(page.message()).toBe("Same as in your lesson.");
    expect(page.line("yours")).toBeNull();
    expect(page.line("lesson")).toEqual([UMBRELLA.korean, []]);
    expect(page.tray()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Next piece|Show the line/ })).toBeNull();
    expect(page.main()).toHaveAccessibleName(/^Finish/);
  });

  it("another line that is right too: both lines, and the words that moved", async () => {
    const page = await openBuild(one);
    await page.tap("역", "에서", "어제", "우산", "을");
    await page.choose("샀어요");
    await page.check();
    expect(page.message()).toBe(`This is right too.${DIFFER}`);
    expect(screen.getByText("Your line")).toBeVisible();
    expect(screen.getByText("In your lesson")).toBeVisible();
    expect(page.line("yours")).toEqual(["역에서 어제 우산을 샀어요.", ["역에서", "어제"]]);
    expect(page.line("lesson")).toEqual([UMBRELLA.korean, ["어제", "역에서"]]);
  });

  it("another form: what both of them mean, the own one first", async () => {
    const page = await openBuild(one);
    await page.build(UMBRELLA, "살 거예요");
    await page.check();
    expect(page.message()).toBe(`Your lesson says it this way.${DIFFER}`);
    expect(page.line("yours")).toEqual(["어제 역에서 우산을 살 거예요.", ["살 거예요"]]);
    expect(page.line("lesson")).toEqual([UMBRELLA.korean, ["샀어요"]]);
    const forms = screen.getByRole("list", { name: "What the forms mean" });
    expect(within(forms).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["살 거예요 akan membeli", "샀어요 sudah membeli"]);
    expect(within(forms).getByText("akan membeli").closest(".pen")).not.toBeNull();
  });

  it("the extra particle: what both of them do, in normal text", async () => {
    const page = await openBuild(one);
    await page.tap("어제", "역", "에", "우산", "을");
    await page.choose("샀어요");
    await page.check();
    expect(page.message()).toBe(`Your lesson says it this way.${DIFFER}`);
    expect(page.line("yours")).toEqual(["어제 역에 우산을 샀어요.", ["에"]]);
    expect(page.line("lesson")).toEqual([UMBRELLA.korean, ["에서"]]);
    const particles = screen.getByRole("list", { name: "What the particles do" });
    expect(within(particles).getAllByRole("listitem").map((row) => row.textContent)).toEqual(["에 menandai tujuan", "에서 menandai bagian ini"]);
    expect(within(particles).getByText("menandai tujuan").closest(".pen")).toBeNull();
  });

  it("another order that Claude did not list: it may be right too", async () => {
    const page = await openBuild(one);
    await page.tap("우산", "을", "어제", "역", "에서");
    await page.choose("샀어요");
    await page.check();
    expect(page.message()).toBe(`Your lesson says it this way.${DIFFER} ${MAY}`);
  });

  describe("a particle is missing", () => {
    const NEW = "Kemarin saya bertemu teman sekolah.";
    const { school } = GOOD_EXERCISES;
    const without = async (kinds: Parameters<typeof withoutParticles>[1][], pieces = ["어제", "학교", "친구", "를"], line = school) => {
      const page = await openBuild({ cases: [kinds.length > 0 ? withoutParticles(line, ...kinds) : line] });
      await page.tap(...pieces);
      await page.choose("만났어요");
      await page.check();
      return page;
    };
    const newMeaning = () => document.querySelector("[data-part=new-meaning]");

    it("the meaning changes: a sentence, and under the own line what it means now", async () => {
      const page = await without([["changes", NEW], "same"]);
      expect(page.message()).toBe(`Your lesson says it this way.${DIFFER}Without 에서 the meaning changes.`);
      expect(screen.getByText("에서", { selector: "[data-part=message] span" })).toHaveAttribute("lang", "ko");
      expect(newMeaning()).toHaveTextContent(`Now it means ${NEW}`);
      expect(screen.getByText(NEW).closest(".pen")).not.toBeNull();
      expect(screen.getByText(NEW).closest("[lang]")).toHaveAttribute("lang", "id");
      expect(screen.getByText("Now it means").closest(".pen")).toBeNull();
      // Directly between the own line and the name of the other one, and not read out twice.
      expect(newMeaning()!.previousElementSibling).toHaveAttribute("data-line", "yours");
      expect(newMeaning()!.nextElementSibling).toHaveTextContent(/^In your lesson/);
      expect(newMeaning()!.closest("[role=status]")).toBeNull();
      expect(document.querySelector("main")!.textContent).not.toMatch(/wrong|mistake|bad|correct/i);
    });

    it("is smaller when one of the two meanings is long", async () => {
      await without([["changes", NEW], "same"]);
      expect(newMeaning()).toHaveClass("tablet:text-[34px]");
      cleanup();
      await without([["changes", `${NEW} Dan lagi.`.padEnd(46, "a")], "same"]);
      expect(newMeaning()).not.toHaveClass("tablet:text-[34px]");
    });

    it.each<[string, Parameters<typeof withoutParticles>[1][], string]>([
      ["it is needed", ["needed", "same"], "This line needs 에서."],
      ["it is unclear", ["unclear", "same"], "Without 에서 the meaning may change. Sona cannot tell."],
      ["the line was prepared before", [], "Without 에서 the meaning may change. Sona cannot tell."],
    ])("%s: only a sentence", async (_name, kinds, sentence) => {
      const page = await without(kinds);
      expect(page.message()).toBe(`Your lesson says it this way.${DIFFER}${sentence}`);
      expect(newMeaning()).toBeNull();
    });

    it("the same meaning is right too, and a particle at another word only differs", async () => {
      const page = await without([["changes", NEW], "same"], ["어제", "학교", "에서", "친구"]);
      expect(page.message()).toBe(`This is right too.${DIFFER}`);
      cleanup();
      const other = await without([["changes", NEW], "same"], ["어제", "학교", "를", "친구", "에서"]);
      expect(other.message()).toBe(`Your lesson says it this way.${DIFFER}`);
      expect(newMeaning()).toBeNull();
    });
  });

  it("never says that a line is wrong", async () => {
    const page = await openBuild(one);
    await page.tap("을", "에");
    await page.choose("사고 싶어요");
    await page.check();
    expect(document.querySelector("main")!.textContent).not.toMatch(/wrong|mistake|bad|correct|not right/i);
  });

  it("keeps a long form together, and cuts it only at a space", async () => {
    const talk = exerciseCase("친구와 이야기할 수 있어요.", "Saya bisa mengobrol dengan teman.", {
      words: "친구|와",
      verb: ["이야기하다", "이야기할 수 있어요", "can", "bisa mengobrol"],
      others: [["이야기하고 싶어요", "want", "ingin mengobrol"], ["이야기하지 않아요", "not", "tidak mengobrol"]],
      extra: ["에", "menandai tujuan"],
    });
    const page = await openBuild({ cases: [talk], isPhone: true });
    await page.build(talk);
    const parts = [...document.querySelectorAll<HTMLElement>("[data-verb]")];
    expect(parts).toHaveLength(2);
    // One of them is enough for the keyboard and a screen reader.
    expect(screen.getAllByRole("button", { name: /^이야기할 수 있어요 ?, the verb$/ })).toHaveLength(1);
    await page.check();
    expect(page.line("lesson")).toEqual([talk.korean, []]);
  });
});

describe("the hints", () => {
  it("Next piece builds the line from nothing, then the form, then shows it", async () => {
    const page = await openBuild(one);
    const steps = [["어제"], ["어제", "역"], ["어제", "역", "에서"], ["어제", "역", "에서", "우산"], ["어제", "역", "에서", "우산", "을"]];
    for (const step of steps) {
      await page.press("Next piece");
      expect(page.placed()).toEqual(step);
    }
    expect(page.message()).toBe(PUT);
    await page.press("Next piece");
    expect(document.querySelector<HTMLElement>("[data-verb]")!.dataset.verb).toBe("샀어요");
    expect(page.message()).toBe(PUT);
    await page.press("Next piece");
    expect(page.message()).toBe("This is the line.");
    expect(page.line("yours")).toBeNull();
  });

  it("Next piece puts a missing word between the others, and the extra particle goes back", async () => {
    const page = await openBuild(one);
    await page.tap("어제", "우산");
    await page.press("Next piece");
    expect(page.placed()).toEqual(["어제", "역", "우산"]);
    await page.tap("에");
    expect(page.placed()).toEqual(["어제", "역", "에", "우산"]);
    await page.press("Next piece");
    expect(page.placed()).toEqual(["어제", "역", "에서", "우산"]);
    expect(page.tray().map(({ dataset }) => dataset.word)).toContain("에");
  });

  it("Show the line works at any time, and shows only the line of the lesson", async () => {
    const page = await openBuild(one);
    await page.tap("역");
    await page.press("Show the line");
    expect(page.asked("build/check")[0]!.input).toMatchObject({ pieces: [], form: null });
    expect(page.message()).toBe("This is the line.");
    expect(page.line("lesson")).toEqual([UMBRELLA.korean, []]);
    expect(page.line("yours")).toBeNull();
  });
});

describe("the answer stays hidden", () => {
  it("nothing in the page or from the server has it before Check", async () => {
    const page = await openBuild(one);
    const { extra, right } = exerciseOf(UMBRELLA);
    await page.tap("역", "어제");
    await page.press("Next piece");
    const secrets = [UMBRELLA.korean, "At the bakery", "lesson:1", ".mp3", right.means, extra.does, "akan membeli"];
    const hint = page.pretended["build/nextPiece"]({ id: lineToBuild(UMBRELLA).id, pieces: [], form: null });
    const seen = document.documentElement.outerHTML + JSON.stringify([page.pretended["build/getRound"](), roundToBuild([UMBRELLA]), hint]);
    for (const secret of secrets) {
      expect(seen).not.toContain(secret);
    }
    expect(document.querySelector("a[href*=lesson]")).toBeNull();
    expect(page.audio().getAttribute("src")).toBeNull();
  });
});

describe("when something goes wrong", () => {
  it.each(["Check", "Next piece", "Show the line"])("%s without the server: everything stays, and the next tap works", async (name) => {
    let isDown = true;
    const page = await openBuild(one);
    for (const method of ["build/check", "build/nextPiece"] as const) {
      const good = page.pretended[method] as (input: any) => unknown;
      page.answers[method] = (input: any) => (isDown ? new TypeError("Failed to fetch") : good(input));
    }
    await page.build(UMBRELLA);
    await page.press(new RegExp(`^${name}`));
    expect(screen.getByRole("alert")).toHaveTextContent(UNREACHABLE);
    expect(page.message()).toBe(UNREACHABLE);
    expect(page.placed()).toHaveLength(5);
    expect(page.main()).toHaveAccessibleName(/^Check/);
    isDown = false;
    await page.press(new RegExp(`^${name}`));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(page.message()).toBe(name === "Check" ? "Same as in your lesson." : "This is the line.");
  });

  it("has a shorter text on a phone, and goes away with the next piece", async () => {
    const page = await openBuild({ ...one, isPhone: true, change: { "build/nextPiece": () => new TypeError("Failed to fetch") } });
    await page.press("Next piece");
    expect(page.message()).toBe("Sona cannot reach the server.");
    await page.tap("역");
    expect(page.message()).toBe(PUT);
  });

  it.each(["Check", "Next piece", "Show the line"])("%s for a line that was changed: only the way on", async (name) => {
    const changed = () => ({ kind: "changed" });
    const page = await openBuild({ change: { "build/check": changed, "build/nextPiece": changed } });
    await page.build(UMBRELLA);
    await page.press(new RegExp(`^${name}`));
    expect(screen.getByRole("alert")).toHaveTextContent("This line was changed.");
    expect(screen.getByText(UMBRELLA.meaning)).toBeVisible();
    expect(page.line("yours")).toEqual(["어제 역에서 우산을 샀어요", []]);
    expect(page.tray()).toHaveLength(0);
    expect(page.voice()).toBeNull();
    expect(screen.queryByRole("button", { name: /Next piece|Show the line|Break it down/ })).toBeNull();
    await wait(500);
    await page.press(/^Next line/);
    expect(page.message()).toBe(PUT);
    expect(screen.getByText(DOOR.meaning)).toBeVisible();
    expect(page.placed()).toEqual([]);
  });

  it("does nothing with the pieces while the server is asked, and says it after a moment", async () => {
    let answer = (_: unknown) => {};
    const page = await openBuild({ ...one, change: { "build/check": () => new Promise((resolve) => (answer = resolve)) } });
    await page.build(UMBRELLA);
    await page.check();
    await page.press(/^particle 을/);
    expect(page.placed()).toHaveLength(5);
    await wait(500);
    expect(page.main()).toHaveTextContent("Loading...");
    answer({ kind: "changed" });
    await wait(0);
    expect(page.message()).toBe("This line was changed.");
  });
});
