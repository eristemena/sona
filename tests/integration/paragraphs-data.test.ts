import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => void (server = await createMeanings()));
afterEach(() => server.close());

const paste = (text: string, more: object = {}) =>
  server.api("content/createArticleFromPaste", { text, difficulty: 1, ...more });
const save = (contentItemId: string, input: object = {}) =>
  server.api("content/updateContent", { contentItemId, blockOps: [], ...input });
const blocksOf = (id: string) => server.api<any[]>("content/getContentBlocks", id);
const show = (blocks: any[]) =>
  blocks.map(({ korean, startsParagraph }) => `${startsParagraph ? "/" : ""}${korean}`).join(" ");
const shown = async (id: string) => show(await blocksOf(id));
const marks = () => server.database.prepare("SELECT starts_paragraph FROM content_blocks ORDER BY content_item_id, sentence_ordinal").pluck().all();

/** Three verses: 하나 둘, 셋 넷, 다섯 여섯. */
const VERSES = "하나\n둘\n\n셋\n넷\n\n다섯\n여섯";
async function openSong() {
  const { item, blocks } = await paste(VERSES, { isSong: true });
  const ids = Object.fromEntries(blocks.map((block: any) => [block.korean, block.id])) as Record<string, string>;
  const remove = (...names: string[]) => names.map((name) => ({ op: "delete", blockId: ids[name] }));
  /** What a page of today sends for the start. */
  const expected = async () => {
    const now = await blocksOf(item.id);
    return {
      title: item.title,
      difficulty: 1,
      sentences: now.map(({ korean }) => korean),
      paragraphStarts: now.filter(({ startsParagraph }) => startsParagraph).map(({ id }) => id),
    };
  };
  return { id: item.id as string, ids, remove, expected };
}

describe("the mark", () => {
  it("is a new column that really was added, and old lines have none", async () => {
    server.lesson(["비가 와요.", "우산이 없어요."]);
    expect(marks()).toEqual([0, 0]);
    expect(server.database.prepare("SELECT name FROM schema_migrations WHERE version = 22").pluck().get()).toBe(
      "022_content_library_v11",
    );
    expect(() => server.database.exec("UPDATE content_blocks SET starts_paragraph = 2")).toThrow(/CHECK/);
  });

  it("is in each answer, and only when it is there", async () => {
    const { item, blocks } = await paste(VERSES, { isSong: true });
    const expected = "하나 둘 /셋 넷 /다섯 여섯";
    expect(show(blocks)).toBe(expected);
    expect(blocks[0]).not.toHaveProperty("startsParagraph");
    expect(await shown(item.id)).toBe(expected);
    expect(show((await save(item.id, { title: "New" })).blocks)).toBe(expected);
    expect(show((await server.api("reading/getReadingSession", { contentItemId: item.id, language: "en" })).blocks)).toBe(expected);
    expect(item.blockCount).toBe(6);
  });

  it("never counts on line 1, and the next save removes it there", async () => {
    const { id, blockIds } = server.lesson(["하나", "둘", "셋"]);
    server.database.exec("UPDATE content_blocks SET starts_paragraph = 1 WHERE sentence_ordinal != 2");
    expect(await shown(id)).toBe("하나 둘 /셋");
    expect(show((await server.api("reading/getReadingSession", { contentItemId: id, language: "en" })).blocks)).toBe("하나 둘 /셋");

    // Also for a page that knows no spaces: the old line 1 gets none when a line comes before it.
    await save(id, { blockOps: [{ op: "add", korean: "영", insertAfterOrdinal: 0 }] });
    expect(await shown(id)).toBe("영 하나 둘 /셋");
    expect(blockIds).toHaveLength(3);
  });
});

describe("a new lesson", () => {
  it("a text has its paragraphs too", async () => {
    const { item } = await paste("물이 끓어요. 차를 마셔요.\r\n\r\n비가 와요.");
    expect((await blocksOf(item.id)).map(({ startsParagraph }) => startsParagraph)).toEqual([undefined, undefined, true]);
  });

  it("subtitles have none, also with empty lines in the file", async () => {
    await server.api("content/importSrt", {
      fileName: "a.srt",
      fileContent: "1\n00:00:01,000 --> 00:00:02,000\n안녕하세요.\n\n\n2\n00:00:03,000 --> 00:00:04,000\n비가 와요.\n",
      difficulty: 1,
    });
    expect(marks()).toEqual([0, 0]);
  });

  it("the same text with other empty lines is the same text", async () => {
    const first = await paste(VERSES, { isSong: true });
    const second = await paste("하나\n둘\n셋\n\n\n넷\n다섯\n여섯", { isSong: true });
    expect(second).toMatchObject({ ok: false, reason: "duplicate-warning", matchingItemIds: [first.item.id] });

    // Also after only the spaces of the first one changed.
    await save(first.item.id, { paragraphStarts: [] });
    expect(await paste(VERSES, { isSong: true })).toMatchObject({ reason: "duplicate-warning" });
  });
});

describe("saving the spaces", () => {
  it("changes nothing else, asks nothing, and is not paid", async () => {
    server.addCards(["우산", "비"]);
    const { item, blocks } = await paste("비가 와요.\n우산이 없어요.\n추워요.");
    const [first, second, third] = blocks;
    await server.api("reading/ensureBreakdown", { blockId: first.id, language: "id", again: false });
    await server.api("reading/ensureBlockAudio", { blockId: first.id, speed: "normal" });
    await server.api("reading/addToDeck", { blockId: second.id, token: "없어요", canonicalForm: "없다", sentenceContext: "우산이 없어요." });
    await server.api("reading/saveReadingProgress", {
      contentItemId: item.id, activeBlockId: second.id, playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null,
    });

    const tables = server.database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").pluck().all() as string[];
    const everything = () =>
      JSON.stringify(tables.map((table) => server.rowsOf(table).map((row) => ({ ...(row as object), starts_paragraph: undefined }))));
    const before = everything();
    const asked = server.requests.length;

    const saved = await save(item.id, {
      paragraphStarts: [second.id, third.id],
      expected: { title: item.title, difficulty: 1, sentences: blocks.map(({ korean }: any) => korean), paragraphStarts: [] },
    });
    expect(saved.ok).toBe(true);
    expect(saved.blocks.map(({ startsParagraph }: any) => startsParagraph)).toEqual([undefined, true, true]);
    expect(everything()).toBe(before);
    expect(server.requests).toHaveLength(asked);

    // The saved voice and breakdown are used again.
    await server.api("reading/ensureBreakdown", { blockId: first.id, language: "id", again: false });
    expect((await server.api("reading/ensureBlockAudio", { blockId: first.id, speed: "normal" })).fromCache).toBe(true);
    expect(server.requests).toHaveLength(asked);
  });

  it("can take them away, and give one to a new line", async () => {
    const { id, ids, expected } = await openSong();
    await save(id, {
      blockOps: [{ op: "add", korean: "새", insertAfterOrdinal: 2, startsParagraph: true }],
      paragraphStarts: [ids["다섯"]],
      expected: await expected(),
    });
    expect(await shown(id)).toBe("하나 둘 /새 셋 넷 /다섯 여섯");
    await save(id, { paragraphStarts: [], expected: await expected() });
    expect(await shown(id)).toBe("하나 둘 새 셋 넷 다섯 여섯");
  });

  it("a new line that stayed empty gives its space to the next line", async () => {
    const { id, ids, expected } = await openSong();
    await save(id, {
      blockOps: [{ op: "add", korean: "", insertAfterOrdinal: 3, startsParagraph: true }],
      paragraphStarts: [ids["셋"], ids["다섯"]],
      expected: await expected(),
    });
    expect(await shown(id)).toBe("하나 둘 /셋 /넷 /다섯 여섯");
  });

  it("an id of another lesson or of no line changes nothing", async () => {
    const other = server.lesson(["하나", "둘"]);
    const { id, ids } = await openSong();
    await save(id, { paragraphStarts: [other.blockIds[1], "nothing", ids["둘"]] });
    expect(await shown(id)).toBe("하나 /둘 셋 넷 다섯 여섯");
    expect(await shown(other.id)).toBe("하나 둘");
  });
});

describe("two tabs", () => {
  it("the second one is refused, also when only a space differs", async () => {
    const { id, ids, expected } = await openSong();
    const atStart = await expected();
    expect((await save(id, { paragraphStarts: [ids["셋"]], expected: atStart })).ok).toBe(true);

    expect(await save(id, { title: "Mine", paragraphStarts: atStart.paragraphStarts, expected: atStart })).toMatchObject({
      ok: false,
      message: "This lesson was changed in another tab. Copy your new text, then reload the page.",
    });
    expect(await shown(id)).toBe("하나 둘 /셋 넷 다섯 여섯");
  });
});

describe("a page from before the update", () => {
  /** It sends only the lines. */
  async function oldPage(ops: (song: Awaited<ReturnType<typeof openSong>>) => object[]) {
    const song = await openSong();
    const { paragraphStarts: _, ...expected } = await song.expected();
    expect((await save(song.id, { blockOps: ops(song), expected })).ok).toBe(true);
    return shown(song.id);
  }

  it.each<[string, string[], string]>([
    ["nothing", [], "하나 둘 /셋 넷 /다섯 여섯"],
    ["the first line of a paragraph", ["셋"], "하나 둘 /넷 /다섯 여섯"],
    ["a whole paragraph", ["셋", "넷"], "하나 둘 /다섯 여섯"],
    ["the first lines of the lesson", ["하나", "둘"], "셋 넷 /다섯 여섯"],
    ["the last paragraph", ["다섯", "여섯"], "하나 둘 /셋 넷"],
  ])("deletes %s", async (_name, names, lines) => {
    expect(await oldPage(({ remove }) => remove(...names))).toBe(lines);
  });

  it("adds a line above the space, and changes a line", async () => {
    expect(await oldPage(() => [{ op: "add", korean: "새", insertAfterOrdinal: 2 }])).toBe("하나 둘 새 /셋 넷 /다섯 여섯");
    server.database.exec("DELETE FROM content_library_items");
    expect(await oldPage(({ ids }) => [{ op: "edit", blockId: ids["셋"], korean: "삼" }])).toBe("하나 둘 /삼 넷 /다섯 여섯");
    server.database.exec("DELETE FROM content_library_items");
    expect(
      await oldPage(({ remove }) => [...remove("셋"), { op: "add", korean: "새", insertAfterOrdinal: 2 }]),
    ).toBe("하나 둘 새 /넷 /다섯 여섯");
  });
});

describe("the requests", () => {
  it("refuse a wrong value", async () => {
    const { id, ids } = await openSong();
    const wrong = [
      { paragraphStarts: ids["셋"] },
      { paragraphStarts: [1] },
      { paragraphStarts: null },
      { blockOps: [{ op: "add", korean: "새", insertAfterOrdinal: 1, startsParagraph: 1 }] },
      { blockOps: [{ op: "edit", blockId: ids["셋"], korean: "셋", startsParagraph: true }] },
      { expected: { title: "하나", difficulty: 1, sentences: [], paragraphStarts: "x" } },
    ];
    for (const input of wrong) {
      expect((await server.post("content/updateContent", { contentItemId: id, blockOps: [], ...input })).statusCode).toBe(400);
    }
    expect(await shown(id)).toBe("하나 둘 /셋 넷 /다섯 여섯");
  });
});

describe("the version before", () => {
  it("can add, change and delete on the new data, and the other spaces stay", async () => {
    const { id, ids } = await openSong();
    const { database } = server;
    // Its own statements, as they were at 9f11de1.
    const insert = database.prepare(
      `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, romanization, tokens_json, annotations_json, difficulty, source_type, audio_offset, created_at)
       VALUES (?, ?, ?, ?, NULL, '[]', '{}', 1, 'article', NULL, 1)`,
    );
    database.prepare("DELETE FROM content_blocks WHERE id = ?").run(ids["셋"]);
    database.prepare("UPDATE content_blocks SET korean = ?, tokens_json = '[]', annotations_json = '{}', romanization = NULL WHERE id = ?").run("육", ids["여섯"]);
    database.prepare("UPDATE content_blocks SET sentence_ordinal = 7 WHERE id = ?").run(ids["여섯"]);
    insert.run("old-new", id, 6, "새");

    // Only the space of the deleted line is lost.
    expect(await shown(id)).toBe("하나 둘 넷 /다섯 새 육");
  });
});
