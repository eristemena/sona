import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { splitSongLines } from "../../packages/domain/src/content/song-lines.js";
import { createMeanings, type Meanings } from "../setup/meanings.js";

// All lines are invented.
const SONG = `비 오는 정류장에 서 있어
신발 속에도 비가 와. 그래도 좋아. 정말 좋아

Rain in my shoes
Rain on my way home

우산은 집에 있고
나는 여기 있어

[Chorus]
천천히 걸어가자, oh oh
물이 끓어요! 차를 마셔요!

Tell me why
You never call

우산은 집에 있고
나는 여기 있어
창밖은 아직 밤. 음, 밤이야?`;
const LINES = SONG.split("\n").filter(Boolean);

describe("the lines of a song", () => {
  it("each line stays one line, and empty lines do not count", () => {
    expect(LINES).toHaveLength(14);
    expect(splitSongLines(SONG)).toEqual(LINES);
  });

  it.each([["\r\n"], ["\r"], ["\u2028"], ["\u2029"]])("knows the end of a line %j", (end) => {
    expect(splitSongLines(SONG.replaceAll("\n", end))).toEqual(LINES);
  });

  it("many spaces are one, and none stands at the start or the end", () => {
    expect(splitSongLines("  첫\u00a0\u00a0 줄\t이야 \n\u3000둘째  줄\u00a0")).toEqual(["첫 줄 이야", "둘째 줄"]);
  });

  it("a line with nothing to see is empty, and a hidden sign goes away", () => {
    expect(splitSongLines("첫 줄\n \u00a0\n\u200b\n\ufeff\u2060\n\u3164\n\u200b둘째\u200b 줄")).toEqual(["첫 줄", "둘째 줄"]);
  });

  it("a line with only a sign stays", () => {
    expect(splitSongLines("첫 줄\n...\n♪\n-")).toEqual(["첫 줄", "...", "♪", "-"]);
  });

  it("a text without an end of a line is one line, and no text is none", () => {
    expect(splitSongLines("물이 끓어요. 차를 마셔요.")).toEqual(["물이 끓어요. 차를 마셔요."]);
    expect(splitSongLines("")).toEqual([]);
    expect(splitSongLines(" \n\n \u200b")).toEqual([]);
  });
});

describe("saving a song", () => {
  let server: Meanings;
  beforeEach(async () => void (server = await createMeanings()));
  afterEach(() => server.close());

  const paste = (text: string, more: object = {}) =>
    server.api("content/createArticleFromPaste", { text, difficulty: 1, isSong: true, ...more });

  it("saves just these lines, and the text of a normal lesson is cut as before", async () => {
    const song = await paste(SONG);
    expect(song.item).toMatchObject({ blockCount: 14, isSong: true, sourceType: "article", provenanceLabel: "Article paste" });
    expect(song.blocks.map(({ korean }: { korean: string }) => korean)).toEqual(LINES);

    const text = await paste(SONG, { isSong: false, confirmDuplicate: true });
    // Two English parts are one line each there.
    expect(text.item).toMatchObject({ blockCount: 12, isSong: false });
    expect((await paste("물이 끓어요. 차를 마셔요.", { isSong: false })).item.blockCount).toBe(2);
  });

  it("the title is the whole first line, and a long one is cut", async () => {
    const titleOf = async (text: string, more?: object) => (await paste(text, more)).item.title;
    expect(await titleOf("\n물이 끓어요. 차를 마셔요.\n둘째 줄")).toBe("물이 끓어요. 차를 마셔요.");
    expect(await titleOf(`${"가".repeat(48)}\n둘째 줄`)).toBe("가".repeat(48));
    expect(await titleOf(`${"나".repeat(49)}\n둘째 줄`)).toBe(`${"나".repeat(45)}...`);
    expect(await titleOf("다른 노래\n둘째 줄", { title: " Rain in my shoes - Nobody " })).toBe("Rain in my shoes - Nobody");
    // As before for a text.
    expect(await titleOf("비가 와요. 우산이 없어요.", { isSong: false })).toBe("비가 와요.");
  });

  it("finds the same text also when it was cut in another way", async () => {
    const text = await paste(SONG, { isSong: false });
    expect(await paste(SONG)).toMatchObject({ ok: false, reason: "duplicate-warning", matchingItemIds: [text.item.id] });
    const song = await paste(SONG, { confirmDuplicate: true });
    expect(await paste(SONG.replaceAll("\n", "\n\n"), { isSong: false })).toMatchObject({
      ok: false, matchingItemIds: [song.item.id, text.item.id],
    });
  });

  it("a text with nothing to see is refused", async () => {
    expect(await paste(" \n\u200b\n")).toMatchObject({ ok: false, reason: "invalid-input", message: "Write or paste a song first." });
    expect(server.rowsOf("content_library_items")).toEqual([]);
  });
});
