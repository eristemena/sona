import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => void (server = await createMeanings()));
afterEach(() => server.close());

const paste = (text: string, more: object = {}) =>
  server.api("content/createArticleFromPaste", { text, difficulty: 1, ...more });
const importSubtitles = () =>
  server.api("content/importSrt", {
    fileName: "drama.srt", fileContent: "1\n00:00:01,000 --> 00:00:02,000\n안녕하세요.\n", difficulty: 2,
  });
/** As Claude makes one. */
function addGenerated() {
  const { id } = server.lesson(["문장이 좋아요."]);
  server.database.prepare("UPDATE content_library_items SET source_type = 'generated' WHERE id = ?").run(id);
  return id;
}
const listed = async (id: string) =>
  (await server.api<Array<{ id: string }>>("content/listLibraryItems")).find((lesson) => lesson.id === id) as any;
const move = (contentItemId: string, isSong: boolean) => server.post("content/setSong", { contentItemId, isSong });

const tables = () =>
  server.database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").pluck().all() as string[];
/** Every row of every table, and the marks alone. */
function everything() {
  const marks = server.database.prepare("SELECT id, is_song FROM content_library_items ORDER BY id").all();
  const rows = Object.fromEntries(tables().map((table) => [table, server.rowsOf(table).map((row) => ({ ...(row as object) }))]));
  rows.content_library_items!.forEach((row) => delete (row as { is_song?: number }).is_song);
  return { marks, rows: JSON.stringify(rows) };
}

describe("the mark", () => {
  it("is a new column, and all old rows stay as they were", async () => {
    await paste("비가 와요. 우산이 없어요.");
    const old = everything();
    server.database.exec("ALTER TABLE content_library_items DROP COLUMN is_song");
    server.database.exec(readFileSync("packages/data/src/sqlite/migrations/018_content_library_v7.sql", "utf8"));

    expect(everything()).toEqual(old);
    expect(old.marks).toEqual([{ id: expect.any(String), is_song: 0 }]);
    expect(server.database.prepare("SELECT name FROM schema_migrations WHERE version = 18").pluck().get()).toBe(
      "018_content_library_v7",
    );
    expect(() => server.database.exec("UPDATE content_library_items SET is_song = 2")).toThrow(/CHECK/);
  });

  it("is in the answer of saving, of the list and of editing", async () => {
    const { item } = await paste("첫 줄\n둘째 줄", { isSong: true });
    expect(item.isSong).toBe(true);
    expect(await listed(item.id)).toMatchObject({ isSong: true });

    const edited = await server.api("content/updateContent", { contentItemId: item.id, title: "New", blockOps: [] });
    expect(edited.item).toMatchObject({ title: "New", isSong: true });
    expect(await listed(item.id)).toMatchObject({ isSong: true });
  });

  it("is not there for all other ways to add a lesson", async () => {
    for (const { item } of [await paste("비가 와요."), await importSubtitles()]) {
      expect(item.isSong).toBe(false);
      expect(await listed(item.id)).toMatchObject({ isSong: false });
    }
    expect(await listed(addGenerated())).toMatchObject({ isSong: false });
  });
});

describe("the move", () => {
  it("changes only the mark, there and back, also twice", async () => {
    server.addCards(["우산", "비"]);
    const text = await paste("비가 와요.\n우산이 없어요.\n비가 와요.");
    const subtitles = await importSubtitles();
    const [first, second] = text.blocks;
    // With meanings, a breakdown, a clip, a card and a place.
    await server.api("reading/ensureBreakdown", { blockId: first.id, language: "id", again: false });
    await server.api("reading/ensureBlockAudio", { blockId: first.id, speed: "normal" });
    await server.api("reading/addToDeck", { blockId: first.id, token: "비가", canonicalForm: "비", sentenceContext: "비가 와요." });
    await server.api("reading/saveReadingProgress", {
      contentItemId: text.item.id, activeBlockId: second.id, playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null,
    });
    const before = everything();
    expect(server.rowsOf("line_breakdowns")).toHaveLength(1);
    const asked = server.requests.length;

    for (const id of [text.item.id, subtitles.item.id]) {
      for (const isSong of [true, true, false, false, true]) {
        const response = await move(id, isSong);
        expect(response.statusCode).toBe(200);
        expect((await listed(id)).isSong).toBe(isSong);
        expect(everything().rows).toBe(before.rows);
      }
      await move(id, false);
    }
    expect(everything()).toEqual(before);
    expect(server.requests).toHaveLength(asked);
  });

  it("a subtitle is a subtitle again", async () => {
    const { item } = await importSubtitles();
    await move(item.id, true);
    expect(await listed(item.id)).toMatchObject({ isSong: true, sourceType: "srt" });
    await move(item.id, false);
    expect(await listed(item.id)).toMatchObject({ isSong: false, sourceType: "srt" });
  });

  it("a generated lesson and a deleted one are refused, each with its reason", async () => {
    const id = addGenerated();
    for (const isSong of [true, false]) {
      const refused = await move(id, isSong);
      expect([refused.statusCode, refused.json().error.message]).toEqual([409, "A lesson that Sona made cannot be a song."]);
    }
    const gone = await move("article:x:1", true);
    expect([gone.statusCode, gone.json().error.message]).toEqual([409, "This lesson was already deleted."]);
    expect(everything().marks).toEqual([{ id, is_song: 0 }]);
  });
});

describe("the requests", () => {
  it("refuse a wrong value, and need a login", async () => {
    const { item } = await paste("비가 와요.");
    const contentItemId = item.id;
    for (const input of [{ contentItemId }, { isSong: true }, { contentItemId, isSong: 1 }, { contentItemId, isSong: true, more: 1 }, undefined]) {
      expect((await server.post("content/setSong", input)).statusCode).toBe(400);
    }
    const text = { text: "다른 노래", difficulty: 1 };
    expect((await server.post("content/createArticleFromPaste", { ...text, isSong: "yes" })).statusCode).toBe(400);
    expect((await server.post("content/createArticleFromPaste", { ...text, isSong: null })).statusCode).toBe(400);

    const loggedOut = await server.app.inject({
      method: "POST", url: "/api/content/setSong", headers: { host: "127.0.0.1:5003" }, payload: { input: { contentItemId, isSong: true } },
    });
    expect(loggedOut.statusCode).toBe(401);
    expect(everything().marks).toEqual([{ id: contentItemId, is_song: 0 }]);
  });
});

describe("the lesson on Today", () => {
  it("says if it is a song", async () => {
    const { item } = await paste("첫 줄\n둘째 줄", { isSong: true });
    const today = () => server.api("shell/getHomeDashboard", { language: "en" });
    expect((await today()).lesson).toMatchObject({ contentItemId: item.id, isSong: true });
    await move(item.id, false);
    expect((await today()).lesson).toMatchObject({ contentItemId: item.id, isSong: false });
  });
});

describe("the question about lost cards", () => {
  it("speaks about lines for a song, and about sentences for all others", async () => {
    const { blocks, item } = await paste("비가 와요\n우산이 없어요", { isSong: true });
    await server.api("reading/addToDeck", { blockId: blocks[0].id, token: "비가", canonicalForm: "비", sentenceContext: "-" });
    const remove = () =>
      server.api("content/updateContent", { contentItemId: item.id, blockOps: [{ op: "delete", blockId: blocks[0].id }] });
    expect((await remove()).message).toBe("1 review card will be lost. It comes from lines that you changed or deleted.");
    await move(item.id, false);
    expect((await remove()).message).toBe("1 review card will be lost. It comes from sentences that you changed or deleted.");
  });
});
