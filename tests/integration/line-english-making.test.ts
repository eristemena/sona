import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPaidLimit } from "../../packages/services/src/limits/paid-limit.js";
import { claudeFailure } from "../setup/claude.js";
import { createEnglish, englishOf, linesOf, writeAll, type AskedLine, type English } from "../setup/line-english.js";

const FAILED = "Claude could not give a good answer. Try again.";
const NO_ANSWER = "Claude does not answer. Try again later.";

let english: English;
beforeEach(() => void (english = createEnglish()));
afterEach(() => english.database.close());

/** Another start than the one of beforeEach. */
function restart(options: Parameters<typeof createEnglish>[0]) {
  english.database.close();
  english = createEnglish(options);
}

const askedLines = () => english.requests.map(({ lines }) => lines.length);
const askedKorean = () => english.requests.flatMap(({ lines }) => lines.map(({ korean }) => korean));

describe("the first tap in a lesson", () => {
  it("makes the English of all lines with Korean, in one request, and saves it", async () => {
    const lines = ["비가 와요.", "Oh, what a day!", "우산이 없어요."];
    const { blockIds, id } = english.lesson(lines);
    const answer = await english.ensure(blockIds[2]!);

    expect(askedKorean()).toEqual(["비가 와요.", "우산이 없어요."]);
    expect(answer).toEqual([
      { blockId: blockIds[0], korean: "비가 와요.", english: englishOf("비가 와요.") },
      { blockId: blockIds[2], korean: "우산이 없어요.", english: englishOf("우산이 없어요.") },
    ]);
    expect(english.shown(id)).toEqual([englishOf("비가 와요."), null, englishOf("우산이 없어요.")]);
    const { body } = english.requests[0]!;
    expect(body).toMatchObject({ model: "claude-sonnet-5-6", max_tokens: 6000 });
    expect(body.output_config.format.schema.properties.lines.items.required).toEqual(["number", "firstWord", "english"]);
    expect(english.requests[0]!.question).not.toContain("Lesson");
  });

  it("pays only once: the next taps ask nothing, also without a key", async () => {
    let key: string | null = "pretend";
    restart({ getTextKey: () => key });
    const { blockIds } = english.lesson(linesOf(3));
    await english.ensure(blockIds[0]!);
    key = null;
    for (const blockId of blockIds) {
      expect(await english.ensure(blockId)).toHaveLength(3);
    }
    expect(english.requests).toHaveLength(1);
  });

  it("asks nothing for a line without Korean", async () => {
    const { blockIds } = english.lesson(["Oh, what a day!", "비가 와요."]);
    expect(await english.ensure(blockIds[0]!)).toEqual([]);
    expect(english.requests).toHaveLength(0);
  });

  it("asks only for the lines that are missing, with their neighbours only to read", async () => {
    const { blockIds, id } = english.lesson(linesOf(30));
    await english.ensure(blockIds[0]!);
    english.database.prepare("UPDATE content_blocks SET korean = '새로운 문장이에요.' WHERE id = ?").run(blockIds[19]);
    await english.ensure(blockIds[19]!);

    const { lines, question } = english.requests[1]!;
    expect(lines).toEqual([{ number: 1, korean: "새로운 문장이에요." }]);
    // 10 lines before and 10 after, and no others.
    const read = [...question.matchAll(/단어(\d+)는/g)].map(([, number]) => Number(number));
    expect(read).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    expect(english.shown(id)[19]).toBe(englishOf("새로운 문장이에요."));
  });

  it("does not know a line that is gone", async () => {
    await expect(english.ensure("nothing")).rejects.toThrow("was not found");
  });
});

describe("a long lesson", () => {
  it("goes in parts of 40 lines, at the same time, and answers when the part of the current line is ready", async () => {
    const { blockIds } = english.lesson(linesOf(61));
    let finishOther = () => {};
    english.setAnswer((lines) =>
      lines[0]!.korean.startsWith("단어1는")
        ? new Promise((resolve) => (finishOther = () => resolve(writeAll(lines))))
        : writeAll(lines),
    );
    const answer = await english.ensure(blockIds[50]!);

    // First the part with the current line.
    expect(askedLines()).toEqual([21, 40]);
    expect(answer).toHaveLength(21);
    finishOther();
    await english.lineEnglishService.whenDone();
    expect(english.saved()).toHaveLength(61);
  });

  it("makes at most 120 lines with one tap, from the current part on, and then from the start", async () => {
    const { blockIds } = english.lesson(linesOf(200));
    await english.ensure(blockIds[170]!);
    await english.lineEnglishService.whenDone();
    expect(english.requests.map(({ lines }) => lines[0]!.korean)).toEqual(["단어161는 좋아요.", "단어1는 좋아요.", "단어41는 좋아요."]);
    expect(english.saved()).toHaveLength(120);

    await english.ensure(blockIds[100]!);
    await english.lineEnglishService.whenDone();
    expect(askedLines()).toEqual([40, 40, 40, 40, 40]);
    expect(english.saved()).toHaveLength(200);
  });

  it("sends a line of more than 1,500 letters alone, and keeps a part under 1,500", async () => {
    const long = `아주 ${"긴".repeat(1600)}`;
    const { blockIds } = english.lesson(["비가 와요.", long, ...linesOf(2), "가".repeat(1490), "우산이 없어요."]);
    await english.ensure(blockIds[1]!);
    await english.lineEnglishService.whenDone();
    expect(english.requests[0]!.lines.map(({ korean }) => korean)).toEqual([long]);
    for (const { lines } of english.requests) {
      const letters = lines.map(({ korean }) => korean.length).reduce((sum, length) => sum + length);
      expect(lines.length === 1 || letters <= 1550).toBe(true);
    }
    // A very long neighbour is cut, so a request stays small.
    expect(english.requests[1]!.question.length).toBeLessThan(2500);
  });

  it("says nothing when another part fails, and asks for it at the next tap", async () => {
    const { blockIds } = english.lesson(linesOf(61));
    english.setAnswer((lines) => (lines.length === 21 ? claudeFailure(529) : writeAll(lines)));
    expect(await english.ensure(blockIds[0]!)).toHaveLength(40);
    await english.lineEnglishService.whenDone();
    english.setAnswer(writeAll);
    expect(await english.ensure(blockIds[60]!)).toHaveLength(61);
    expect(askedLines()).toEqual([40, 21, 21]);
  });
});

describe("two taps at the same time", () => {
  it("wait for the same request", async () => {
    const { blockIds } = english.lesson(linesOf(61));
    const answers = await Promise.all([english.ensure(blockIds[0]!), english.ensure(blockIds[3]!), english.ensure(blockIds[60]!)]);
    answers.forEach((lines, index) => expect(lines.map(({ blockId }) => blockId)).toContain(blockIds[[0, 3, 60][index]!]));
    expect(askedLines()).toEqual([40, 21]);
  });

  it("get the same reason, and the next tap can try again", async () => {
    const { blockIds } = english.lesson(linesOf(3));
    english.setAnswer(() => claudeFailure(529));
    const results = await Promise.allSettled([english.ensure(blockIds[0]!), english.ensure(blockIds[1]!)]);
    expect(results.map((result) => (result as PromiseRejectedResult).reason.message)).toEqual([NO_ANSWER, NO_ANSWER]);
    expect(english.requests).toHaveLength(1);
    english.setAnswer(writeAll);
    expect(await english.ensure(blockIds[1]!)).toHaveLength(3);
  });
});

describe("an answer that is not good", () => {
  const lines = ["비가 와요.", "우산이 없어요.", "집에 가요.", "\"밥을\" 먹어요."];
  const change = (edit: (written: ReturnType<typeof writeAll>, asked: AskedLine[]) => ReturnType<typeof writeAll>) =>
    english.setAnswer((asked) => edit(writeAll(asked), asked));
  const savedKorean = () => english.saved().map(({ korean }) => korean);

  it("without one line: the others are saved, and Try again asks only for this one", async () => {
    const { blockIds } = english.lesson(lines);
    change((written) => written.filter(({ number }) => number !== 2));
    await expect(english.ensure(blockIds[1]!)).rejects.toThrow(FAILED);
    expect(savedKorean()).toEqual([lines[0], lines[2], lines[3]]);

    english.setAnswer(writeAll);
    expect(await english.ensure(blockIds[1]!)).toHaveLength(4);
    expect(english.requests[1]!.lines.map(({ korean }) => korean)).toEqual([lines[1]]);
  });

  it("without another line than the current one: no message", async () => {
    const { blockIds } = english.lesson(lines);
    change((written) => written.filter(({ number }) => number !== 2));
    expect(await english.ensure(blockIds[0]!)).toHaveLength(3);
  });

  it("with a number twice, a number that was not asked, or a text that is not English: not saved", async () => {
    const { blockIds } = english.lesson(lines);
    change(([first, second, third, fourth]) => [
      first!,
      { ...first!, english: "Another one." },
      { ...second!, english: "비가 와요." },
      { ...third!, english: "  I am \n going home.  " },
      fourth!,
      { ...fourth!, number: 9 },
    ]);
    await expect(english.ensure(blockIds[0]!)).rejects.toThrow(FAILED);
    expect(english.saved()).toEqual([
      { korean: lines[2], english: "I am going home." },
      // The signs of a line are not a part of its first word.
      { korean: lines[3], english: englishOf(lines[3]!) },
    ]);
  });

  it("that moved by one line: nothing is saved", async () => {
    const { blockIds } = english.lesson(lines);
    change((written) => written.map((line, index) => ({ ...written[(index + 1) % written.length]!, number: line.number })));
    await expect(english.ensure(blockIds[0]!)).rejects.toThrow(FAILED);
    expect(savedKorean()).toEqual([]);
  });

  it("that is cut, or has another form: nothing is saved, and it is not asked again by itself", async () => {
    const { blockIds } = english.lesson(lines);
    for (const answer of [
      () => Response.json({ content: [{ type: "text", text: '{"lines":[{"number":1' }], stop_reason: "max_tokens", usage: {} }),
      () => Response.json({ content: [{ type: "text", text: '{"other":1}' }], stop_reason: "end_turn", usage: {} }),
      () => Response.json({ content: [{ type: "text", text: '{"lines":[{"number":"1"},null,3]}' }], stop_reason: "end_turn", usage: {} }),
    ]) {
      english.setAnswer(answer);
      await expect(english.ensure(blockIds[0]!)).rejects.toThrow(FAILED);
    }
    expect(english.requests).toHaveLength(3);
    expect(english.saved()).toEqual([]);
  });

  it("that does not come in time", async () => {
    restart({ claude: { limitMs: 30 } });
    const { blockIds } = english.lesson(lines);
    english.setAnswer(() => new Promise(() => {}));
    await expect(english.ensure(blockIds[0]!)).rejects.toThrow(NO_ANSWER);
  });
});

describe("the limit and the key", () => {
  it("counts each request, sends nothing at the limit, and says when to try again", async () => {
    const count = createPaidLimit();
    restart({ countPaidCall: count });
    const { blockIds } = english.lesson(linesOf(61));
    for (let call = 0; call < 99; call += 1) {
      count();
    }
    // Only one request is left. It is for the part with the current line.
    expect(await english.ensure(blockIds[60]!)).toHaveLength(21);
    expect(askedLines()).toEqual([21]);
    await expect(english.ensure(blockIds[0]!)).rejects.toThrow(/^You reached the limit for new AI and audio requests/);
    expect(await english.ensure(blockIds[50]!)).toHaveLength(21);
    expect(english.requests).toHaveLength(1);
  });

  it("says that there is no key", async () => {
    restart({ getTextKey: () => null });
    const { blockIds } = english.lesson(linesOf(2));
    await expect(english.ensure(blockIds[0]!)).rejects.toThrow("Sona has no key for Claude yet.");
  });
});

describe("a lesson that changes while Claude writes", () => {
  it("throws the answer for an edited or deleted line away", async () => {
    const { blockIds, id } = english.lesson(linesOf(3));
    english.setAnswer((lines) => {
      english.database.prepare("UPDATE content_blocks SET korean = '다른 문장이에요.' WHERE id = ?").run(blockIds[1]);
      english.database.prepare("DELETE FROM content_blocks WHERE id = ?").run(blockIds[2]);
      return writeAll(lines);
    });
    expect(await english.ensure(blockIds[0]!)).toHaveLength(1);
    expect(english.shown(id)).toEqual([englishOf("단어1는 좋아요."), null]);
  });

  it("writes an edited line again, also when the old text is still being written", async () => {
    const { blockIds } = english.lesson(linesOf(1));
    const finish: Array<() => void> = [];
    english.setAnswer((lines) => new Promise((resolve) => finish.push(() => resolve(writeAll(lines)))));
    const old = english.ensure(blockIds[0]!);
    await vi.waitFor(() => expect(finish).toHaveLength(1));
    english.database.prepare("UPDATE content_blocks SET korean = '다른 문장이에요.'").run();
    const next = english.ensure(blockIds[0]!);
    await vi.waitFor(() => expect(finish).toHaveLength(2));
    finish[1]!();
    expect(await next).toEqual([{ blockId: blockIds[0], korean: "다른 문장이에요.", english: englishOf("다른 문장이에요.") }]);
    finish[0]!();
    expect(await old).toEqual(await next);
  });
});
