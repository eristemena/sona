import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { countChanges, matchLines, readRows, writeText } from "../../packages/domain/src/content/edited-lines.js";
import { BOUGHT, createExerciseServer } from "../setup/exercise-server.js";
import { createListenServer, LINES } from "../setup/listen.js";
import { createMeanings, type Meanings } from "../setup/meanings.js";

/** All lines are invented. */
const SONG = "고양이가 월세를 내요\n나는 아직 자고 있어요\n\n그래서 오늘도 고양이가 나 대신 시장에 가서 생선을 사요\n월세 월세 월세를 내요\n\n냉장고가 밤마다 노래해요\n월세 월세 월세를 내요";
const [CAT, SLEEP, LONG, RENT, FRIDGE] = readRows(SONG).map(({ korean }) => korean) as [string, string, string, string, string];
const CUT = LONG.replace("고양이가 나", "고양이가\n나").replace("가서 생", "가서\n생");

let server: Meanings;
beforeEach(async () => void (server = await createMeanings()));
afterEach(() => {
  expect(server.database.pragma("foreign_key_check")).toEqual([]);
  return server.close();
});

const blocksOf = (id: string, from: { api: Meanings["api"] } = server) => from.api<any[]>("content/getContentBlocks", id);
const linesOf = (text: string) => readRows(text).map(({ korean, startsParagraph }) => ({ korean, ...(startsParagraph && { startsParagraph }) }));
/** As the page saves the whole text. */
async function save(id: string, text: string, more: object = {}) {
  const lesson = server.database.prepare("SELECT title, difficulty FROM content_library_items WHERE id = ?").get(id) as object;
  const blocks = await blocksOf(id);
  return server.api("content/updateContent", {
    contentItemId: id,
    blockOps: [],
    lines: linesOf(text),
    expected: {
      ...lesson,
      sentences: blocks.map(({ korean }) => korean),
      paragraphStarts: blocks.filter(({ startsParagraph }) => startsParagraph).map(({ id }) => id),
    },
    ...more,
  });
}
async function openSong(text = SONG) {
  const { item, blocks } = await server.api("content/createArticleFromPaste", { text, difficulty: 1, isSong: true });
  return { id: item.id as string, blocks: blocks as any[], ids: blocks.map(({ id }: any) => id) as string[] };
}
const textOf = async (id: string) => writeText(await blocksOf(id));
const place = () => server.database.prepare("SELECT * FROM reading_progress").get() as Record<string, unknown>;
const goTo = (contentItemId: string, activeBlockId: string) =>
  server.api("reading/saveReadingProgress", {
    contentItemId, activeBlockId, playbackState: "paused", playbackRate: 1, currentTimeMs: 900, highlightedTokenIndex: 1,
  });

describe("saving the text", () => {
  it("keeps all data of the lines that nobody touched, and is not paid", async () => {
    const { id, ids } = await openSong();
    // An old text that is not clean stays as it is, letter for letter.
    server.database.prepare("UPDATE content_blocks SET korean = ? WHERE id = ?").run("나는  아직\u200b 자고\n있어요 ", ids[1]);
    for (const blockId of ids) {
      await server.api("reading/ensureBreakdown", { blockId, language: "id", again: false });
      await server.api("reading/ensureBlockAudio", { blockId, speed: "normal" });
      server.database.prepare("INSERT INTO exposure_log (block_id, token, seen_at) VALUES (?, 'x', 1)").run(blockId);
    }
    server.database.exec("UPDATE content_blocks SET audio_offset = sentence_ordinal * 1000, romanization = 'x'");

    const tables = (server.database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all() as string[]).filter(
      (name) => !["web_sessions", "content_library_items", "speech_requests"].includes(name),
    );
    const everything = () =>
      Object.fromEntries(
        tables.map((table) => [
          table,
          server.rowsOf(table).map((row: any) => JSON.stringify({ ...row, sentence_ordinal: 0 })).filter((row) => !row.includes(ids[2]!)).sort(),
        ]),
      );
    const before = everything();
    const asked = server.requests.length;

    // The long line is cut, and line 1 goes to the end.
    const result = await save(id, `${SLEEP}\n\n${CUT}\n${RENT}\n\n${FRIDGE}\n${RENT}\n${CAT}`);
    expect(result.ok).toBe(true);
    expect(await textOf(id)).toBe(`${SLEEP}\n\n${CUT}\n${RENT}\n\n${FRIDGE}\n${RENT}\n${CAT}`);
    const now = await blocksOf(id);
    expect(now.map((block) => block.id)).toEqual([ids[1], ids[2], expect.any(String), expect.any(String), ids[3], ids[4], ids[5], ids[0]]);

    const after = everything();
    const added = now.map((block) => block.id).filter((blockId) => !ids.includes(blockId));
    expect(added).toHaveLength(2);
    after.content_blocks = after.content_blocks!.filter((row) => !added.some((blockId) => row.includes(blockId)));
    expect(after).toEqual(before);
    expect(server.requests).toHaveLength(asked);

    // The changed line keeps its time, and all else is made again only when somebody asks for it.
    expect(server.database.prepare("SELECT korean, audio_offset, romanization, annotations_json FROM content_blocks WHERE id = ?").get(ids[2])).toEqual({
      korean: "그래서 오늘도 고양이가", audio_offset: 3000, romanization: null, annotations_json: "{}",
    });
    expect(server.database.prepare("SELECT COUNT(*) FROM exposure_log WHERE block_id = ?").pluck().get(ids[2])).toBe(1);
    const session = await server.api("reading/getReadingSession", { contentItemId: id, language: "id" });
    expect(session.blocks.map(({ translation }: any) => Boolean(translation))).toEqual([true, false, false, false, true, true, true, true]);
    expect((await server.api("reading/ensureBlockAudio", { blockId: ids[0], speed: "normal" })).fromCache).toBe(true);
    expect(server.requests).toHaveLength(asked);
  });

  it("changes nothing but the lines of the lesson, and the search knows the new text", async () => {
    const { id } = await openSong();
    const lesson = () => server.database.prepare("SELECT * FROM content_library_items WHERE id = ?").get(id) as Record<string, unknown>;
    const { search_text: _s, duplicate_check_text: _d, ...before } = lesson();
    expect((await save(id, "바람이 부는 저녁\n\n친구와 커피를 마셔요")).ok).toBe(true);
    expect(lesson()).toMatchObject(before);
    expect(lesson().search_text).toContain("커피를");
    expect(lesson().search_text).not.toContain("냉장고");
    expect(await server.api("content/createArticleFromPaste", { text: "바람이 부는 저녁\n친구와 커피를 마셔요", difficulty: 1, isSong: true })).toMatchObject({
      reason: "duplicate-warning",
    });

    // Lines that only moved are another text too.
    await save(id, "친구와 커피를 마셔요\n바람이 부는 저녁", { title: "Another name", difficulty: 2 });
    expect(lesson()).toMatchObject({ title: "Another name", difficulty: 2, is_song: 1, search_text: expect.stringMatching(/커피를.*바람이/) });
    expect((await blocksOf(id)).map(({ difficulty }) => difficulty)).toEqual([2, 2]);
  });

  it("is clean: no blanks at the ends, no hidden signs, no empty lines", async () => {
    const { id, ids } = await openSong("하나\n둘");
    await server.api("content/updateContent", {
      contentItemId: id,
      blockOps: [],
      lines: [{ korean: "", startsParagraph: true }, { korean: "  하나 " }, { korean: " \u3164", startsParagraph: true }, { korean: " 새\u200b로운\n줄 " }],
      expected: { title: "하나", difficulty: 1, sentences: ["하나", "둘"], paragraphStarts: [] },
    });
    expect((await blocksOf(id)).map(({ id, korean, startsParagraph }) => [id, korean, startsParagraph])).toEqual([
      [ids[0], "하나", undefined],
      [ids[1], "새로운 줄", true],
    ]);
  });

  it("two saves in the same moment give each line its own id", async () => {
    const { id } = await openSong("하나\n둘");
    const now = Date.now;
    const at = now();
    Date.now = () => at;
    try {
      for (const text of ["가나다\n라마바\n하나\n둘", "하나\n둘\n아자차\n카타파", "거너더\n러머버\n하나\n둘"]) {
        expect((await save(id, text)).ok).toBe(true);
        expect(await textOf(id)).toBe(text);
      }
    } finally {
      Date.now = now;
    }
  });

  it("saves all or nothing", async () => {
    const { id, ids } = await openSong();
    await goTo(id, ids[2]!);
    const all = () => JSON.stringify(["content_blocks", "content_library_items", "reading_progress"].map(server.rowsOf));
    const before = all();
    server.database.exec(`CREATE TRIGGER stop BEFORE DELETE ON content_blocks BEGIN SELECT RAISE(ABORT, 'stop'); END`);
    expect(await save(id, `새로운 노래\n${LONG} 네\n${FRIDGE}`)).toMatchObject({ ok: false });
    expect(all()).toBe(before);
  });

  it.each<[string, string]>([
    ["cut", `${CAT}\n${SLEEP}\n\n${CUT}\n${RENT}\n\n${FRIDGE}\n${RENT}`],
    ["joined", `${CAT} ${SLEEP}\n\n${LONG}\n${RENT}\n\n${FRIDGE}\n${RENT}`],
    ["a verse at the end", `${CAT}\n${SLEEP}\n\n${FRIDGE}\n${RENT}\n\n${LONG}\n${RENT}`],
    ["the last line first", `${RENT}\n${CAT}\n${SLEEP}\n\n${LONG}\n${RENT}\n\n${FRIDGE}`],
    ["many things", `새로워요\n\n${CUT}\n${CAT}\n${RENT} 네\n\n${RENT}`],
    ["all new", "바람이 부는 저녁\n\n친구와 커피를 마셔요"],
  ])("saves what the page counted: %s", async (_name, text) => {
    const { blocks, id } = await openSong();
    const rows = readRows(text);
    const found = matchLines(blocks, rows);
    expect((await save(id, text)).ok).toBe(true);
    const saved = await blocksOf(id);
    expect(writeText(saved)).toBe(text);
    const kept = saved.filter((line) => blocks.some((block) => block.id === line.id));
    const { added, changed, deleted, moved, same } = countChanges(blocks, rows, found);
    expect(saved.length - kept.length).toBe(added);
    expect(blocks.length - kept.length).toBe(deleted);
    expect(kept.filter((line) => blocks.find((block) => block.id === line.id).korean !== line.korean)).toHaveLength(changed);
    expect(kept).toHaveLength(same + moved + changed);
  });
});

describe("the place in the lesson", () => {
  const STOPPED = { playback_state: "idle", current_time_ms: 0, highlighted_token_index: null };
  it.each<[string, number, string, number | null, object]>([
    ["stays at a line that stays", 1, `새로워요\n${CAT}\n${SLEEP}\n${LONG}`, 1, { playback_state: "paused", current_time_ms: 900, highlighted_token_index: 1 }],
    ["goes along with a line that moved", 0, `${SLEEP}\n${LONG}\n${RENT}\n${FRIDGE}\n${RENT}\n${CAT}`, 0, { playback_state: "paused", current_time_ms: 900 }],
    ["is at the start of the first piece of a cut line", 2, `${CAT}\n${SLEEP}\n${CUT}\n${RENT}`, 2, STOPPED],
    ["goes to the next line that is left", 1, `${CAT}\n${RENT}\n${FRIDGE}\n${RENT}`, 3, STOPPED],
    ["goes to the last one when none is after it", 5, `${CAT}\n${SLEEP}`, 1, STOPPED],
    ["is empty when no old line is left", 3, "바람이 부는 저녁\n친구와 커피를 마셔요", null, STOPPED],
  ])("%s", async (_name, from, text, to, more) => {
    const { id, ids } = await openSong();
    await goTo(id, ids[from]!);
    const { is_finished, updated_at } = place();
    expect((await save(id, text)).ok).toBe(true);
    expect(place()).toMatchObject({ active_block_id: to === null ? null : ids[to], is_finished, updated_at, ...more });
  });

  it("a finished lesson stays finished, and opens at line 1", async () => {
    const { id, ids } = await openSong();
    await goTo(id, ids[5]!);
    await save(id, `${SONG}\n새로워요`);
    expect(place()).toMatchObject({ active_block_id: ids[5], is_finished: 1 });
    await save(id, "바람이 부는 저녁\n친구와 커피를 마셔요");
    expect(place()).toMatchObject({ active_block_id: null, is_finished: 1 });
    const { blocks, progress } = await server.api("reading/getReadingSession", { contentItemId: id, language: "en" });
    expect(progress.activeBlockId).toBe(blocks[0].id);
    expect((await server.api("content/listLibraryItems"))[0].place).toMatchObject({ sentenceNumber: 1 });
  });
});

describe("a round that waits", () => {
  it("Listen and build loses changed and deleted lines, and keeps a moved one", async () => {
    const listen = await createListenServer();
    const [first, second, third, fourth, fifth] = LINES;
    await listen.heardLesson([first!, second!, third!, fourth!, fifth!]);
    const result = async (method: string, input: unknown) => (await listen.post(method, input)).json().result;
    const round = await result("listen/getRound", { without: [] });
    expect(round.lines).toHaveLength(5);
    const lines = [third!, fourth!, `${fifth} 네`, first!].map((korean) => ({ korean }));
    const { ok } = await result("content/updateContent", {
      contentItemId: "lesson:1", blockOps: [], lines, expected: { title: "Lesson 1", difficulty: 1, sentences: LINES.slice(0, 5) },
    });
    expect(ok).toBe(true);
    const next = await result("listen/getRound", { without: [] });
    expect(next.id).toBe(round.id);
    expect(next.lines.map(({ korean }: any) => korean).sort()).toEqual([first, third, fourth].sort());
    await listen.close();
  });

  it("Build from meaning keeps a changed line with its old text, and loses a deleted one", async () => {
    const build = await createExerciseServer();
    build.readyLines(BOUGHT.slice(0, 5));
    const round = await build.open();
    expect(round.lines).toHaveLength(5);
    const old = BOUGHT.slice(0, 5).map(({ korean }) => korean);
    const response = await build.call("content/updateContent", {
      contentItemId: "lesson:1",
      blockOps: [],
      lines: [old[4]!, old[1]!, `${old[2]} 네`, old[3]!].map((korean) => ({ korean })),
      expected: { title: "Lesson 1", difficulty: 1, sentences: old },
    });
    expect(response.json().result.ok).toBe(true);
    const next = await build.open();
    expect(next.id).toBe(round.id);
    expect(next.lines.map(({ meaning }: any) => meaning).sort()).toEqual(BOUGHT.slice(1, 5).map(({ meaning }) => meaning).sort());
    expect(build.asked).toEqual([]);
    await build.close();
  });
});

describe("two tabs, old pages and wrong requests", () => {
  it("the second tab is refused, and nothing is saved", async () => {
    const { blocks, id } = await openSong();
    const expected = { title: CAT, difficulty: 1, sentences: blocks.map(({ korean }) => korean), paragraphStarts: [blocks[2].id, blocks[4].id] };
    expect((await save(id, `${SONG}\n첫 번째 탭`, { expected })).ok).toBe(true);
    expect(await save(id, `${SONG}\n두 번째 탭`, { expected })).toMatchObject({
      ok: false, message: "This lesson was changed in another tab. Copy your new text, then reload the page.",
    });
    expect(await textOf(id)).toBe(`${SONG}\n첫 번째 탭`);
  });

  it("the steps of an old page: a line that was emptied goes away, and a new text is clean", async () => {
    const { id, ids } = await openSong("하나\n둘\n\n셋\n넷");
    const { ok } = await server.api("content/updateContent", {
      contentItemId: id,
      blockOps: [
        { op: "edit", blockId: ids[2], korean: " " },
        { op: "edit", blockId: ids[0], korean: " 하나  " },
        { op: "edit", blockId: ids[1], korean: "두\n번째 " },
      ],
    });
    expect(ok).toBe(true);
    expect((await blocksOf(id)).map(({ id, korean, startsParagraph }) => [id, korean, startsParagraph])).toEqual([
      [ids[0], "하나", undefined], [ids[1], "두 번째", undefined], [ids[3], "넷", true],
    ]);
  });

  it("refuses wrong values", async () => {
    const { blocks, id } = await openSong();
    const expected = { title: CAT, difficulty: 1, sentences: blocks.map(({ korean }) => korean) };
    const send = (input: object) => server.post("content/updateContent", { contentItemId: id, blockOps: [], ...input });
    for (const lines of ["하나", [1], ["하나"], [{ korean: 1 }], [{ korean: "하나", startsParagraph: 1 }], [{ korean: "하나", id: "x" }], null]) {
      expect((await send({ lines, expected })).statusCode).toBe(400);
    }
    const lines = [{ korean: "하나" }];
    for (const input of [{ lines }, { lines, expected, blockOps: [{ op: "delete", blockId: blocks[0].id }] }, { lines, expected, paragraphStarts: [] }, { lines: [], expected }, { lines: [{ korean: " " }], expected }]) {
      expect((await send(input)).json().result).toMatchObject({ ok: false, reason: "invalid-input" });
    }
    expect(await textOf(id)).toBe(SONG);
    // A line can be as long as the text of a lesson.
    expect((await send({ lines: [{ korean: "가 ".repeat(20_000) }], expected })).json().result.ok).toBe(true);
  });
});
