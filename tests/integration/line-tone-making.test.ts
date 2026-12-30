import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPaidLimit } from "../../packages/services/src/limits/paid-limit.js";
import { claudeAnswer, claudeFailure } from "../setup/claude.js";
import { createMeanings, hold, type Asked, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => void (server = await createMeanings()));
afterEach(() => server.close());

/** All invented. The second and the fourth line can go wrong. */
const LINES = ["비가 와요.", "여러분, 지금 뭐 하세요?", "야, 너 뭐 해?", "저는 아직 안 먹었어요."];
const GOOD: Record<string, string> = {
  [LINES[0]!]: "Hujan turun.",
  [LINES[1]!]: "Teman-teman sedang apa?",
  [LINES[2]!]: "Eh, kamu lagi ngapain?",
  [LINES[3]!]: "Saya belum makan.",
};
const BAD: Record<string, string> = { [LINES[1]!]: "Kakak-kakak lagi ngapain?", [LINES[3]!]: "Aku belum makan." };

const write = (asked: Asked, texts: Record<string, string | undefined>) => ({
  lines: asked.items.flatMap(({ korean, number }) =>
    texts[korean] ? [{ number, firstWord: korean.match(/[\p{L}]+/u)![0], indonesian: texts[korean] }] : [],
  ),
});
/** What Claude writes at the first question, at the second one, and so on. */
const answers = (...all: Array<Record<string, string | undefined> | Response | (() => Promise<object>)>) =>
  server.answerWith((asked) => {
    const next = all[server.requests.length - 1]!;
    return typeof next === "function" ? next() : next instanceof Response ? next : write(asked, next);
  });

const ensure = (blockId: string) => server.services.lineTextService.ensure(blockId, "id");
const saved = () =>
  Object.fromEntries((server.rowsOf("line_indonesian") as Array<{ korean: string; indonesian: string }>).map(({ indonesian, korean }) => [korean, indonesian]));
const askedKorean = () => server.requests.map(({ items }) => items.map(({ korean }) => korean));

describe("a refused line", () => {
  it("all good at once: one question, and no word about it", async () => {
    const { blockIds } = server.lesson(LINES);
    answers(GOOD);
    await ensure(blockIds[1]!);
    await server.services.lineTextService.whenDone();
    expect(askedKorean()).toEqual([LINES]);
    expect(server.requests[0]!.question).not.toContain("Do not use");
    expect(saved()).toEqual(GOOD);
  });

  it("goes in one more question with the other refused ones, with their words, and the second answer is saved", async () => {
    const { blockIds } = server.lesson(LINES);
    answers({ ...GOOD, ...BAD }, GOOD);
    const lines = await ensure(blockIds[1]!);
    expect(lines.find(({ blockId }) => blockId === blockIds[1])!.text).toBe(GOOD[LINES[1]!]);
    expect(askedKorean()).toEqual([LINES, [LINES[1], LINES[3]]]);
    expect(server.requests[1]!.question).toContain("line 1: ngapain, kakak-kakak; line 2: aku");
    expect(server.requests[1]!.question).toContain(`only to read: ${LINES[0]}`);
    expect(saved()).toEqual(GOOD);
  });

  it("the good lines are saved and shown before the second answer comes", async () => {
    const { blockIds } = server.lesson(LINES);
    const { gate, release } = hold();
    answers({ ...GOOD, ...BAD }, async () => (await gate, write(server.requests[1]!, GOOD)));
    const good = await ensure(blockIds[0]!);
    expect(good.map(({ korean }) => korean)).toEqual([LINES[0], LINES[2]]);
    expect(Object.keys(saved()).sort()).toEqual([LINES[0], LINES[2]].sort());

    // Who waits for a refused line gets it with the second answer, and nobody pays again.
    const refused = Promise.all([ensure(blockIds[1]!), ensure(blockIds[1]!), ensure(blockIds[3]!)]);
    await ensure(blockIds[2]!);
    release();
    expect((await refused).map((lines) => lines.length)).toEqual([4, 4, 4]);
    expect(server.requests).toHaveLength(2);
  });

  it.each([
    ["refused again", { ...GOOD, ...BAD }],
    ["missing", {}],
    ["in the wrong language", { [LINES[1]!]: "What are you all doing?", [LINES[3]!]: "I have not eaten yet." }],
    ["a failure", claudeFailure(529)],
    ["cut off", claudeAnswer("{", "max_tokens")],
  ])("second answer %s: the first one is saved and shows, and there is no third question", async (_, second) => {
    const { blockIds } = server.lesson(LINES);
    answers({ ...GOOD, ...BAD }, second as Record<string, string>);
    const lines = await ensure(blockIds[1]!);
    expect(lines.find(({ blockId }) => blockId === blockIds[1])!.text).toBe(BAD[LINES[1]!]);
    expect(saved()).toEqual({ ...GOOD, ...BAD });
    await ensure(blockIds[1]!);
    await ensure(blockIds[3]!);
    expect(server.requests).toHaveLength(2);
  });

  it("each line of the second answer counts alone", async () => {
    const { blockIds } = server.lesson(LINES);
    answers({ ...GOOD, ...BAD }, { [LINES[1]!]: GOOD[LINES[1]!], [LINES[3]!]: BAD[LINES[3]!] });
    await ensure(blockIds[3]!);
    expect(saved()).toEqual({ ...GOOD, [LINES[3]!]: BAD[LINES[3]!] });
  });

  it("a line that is missing in the first answer works as before", async () => {
    const { blockIds } = server.lesson(LINES);
    answers({ ...GOOD, ...BAD, [LINES[0]!]: undefined }, GOOD, GOOD);
    await expect(ensure(blockIds[0]!)).rejects.toThrow("Claude could not give a good answer. Try again.");
    await server.services.lineTextService.whenDone();
    await ensure(blockIds[0]!);
    expect(askedKorean()).toEqual([LINES, [LINES[1], LINES[3]], [LINES[0]]]);
    expect(saved()).toEqual(GOOD);
  });

  it("an edit in the meantime: the old answer is thrown away, and the new text is asked", async () => {
    const { blockIds } = server.lesson(LINES);
    const next = "여러분, 어디 가세요?";
    const { gate, release } = hold();
    answers(
      { ...GOOD, ...BAD },
      async () => (await gate, write(server.requests[1]!, GOOD)),
      { [next]: "Teman-teman mau ke mana?" },
    );
    await ensure(blockIds[0]!);
    server.database.prepare("UPDATE content_blocks SET korean = ? WHERE id = ?").run(next, blockIds[1]);
    const edited = ensure(blockIds[1]!);
    await vi.waitFor(() => expect(server.requests).toHaveLength(3));
    release();
    await edited;
    await server.services.lineTextService.whenDone();
    expect(saved()).toEqual({ [LINES[0]!]: GOOD[LINES[0]!], [LINES[2]!]: GOOD[LINES[2]!], [LINES[3]!]: GOOD[LINES[3]!], [next]: "Teman-teman mau ke mana?" });
  });

  it("the limit is reached: the first answer is saved, without a message", async () => {
    const count = createPaidLimit();
    server.close();
    server = await createMeanings(undefined, { services: { countPaidCall: count } });
    const { blockIds } = server.lesson(LINES);
    for (let call = 0; call < 99; call += 1) {
      count();
    }
    answers({ ...GOOD, ...BAD }, GOOD);
    await ensure(blockIds[1]!);
    expect(server.requests).toHaveLength(1);
    expect(saved()).toEqual({ ...GOOD, ...BAD });
  });

  it("English has no check and no second question", async () => {
    const { blockIds } = server.lesson(LINES);
    server.answerWith(({ items }) => ({
      lines: items.map(({ korean, number }) => ({ number, firstWord: korean.match(/[\p{L}]+/u)![0], english: "Aku ngapain, kakak-kakak?" })),
    }));
    await server.services.lineTextService.ensure(blockIds[1]!, "en");
    await server.services.lineTextService.whenDone();
    expect(server.requests).toHaveLength(1);
  });
});
