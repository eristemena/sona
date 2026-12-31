import { createHash } from "node:crypto";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createListenServer, LINES } from "../setup/listen.js";

let server: Awaited<ReturnType<typeof createListenServer>>;
const askClaude = vi.fn(async () => {
  throw new Error("Nobody may ask Claude.");
});
beforeEach(async () => {
  server = await createListenServer({
    services: { getTextKey: () => "test", claude: { fetch: askClaude as unknown as typeof fetch } },
  });
});
afterEach(() => server.close());

const koreanOf = (round: { lines: Array<{ korean: string }> }) => round.lines.map(({ korean }) => korean);
const edit = (blockId: string, korean: string) =>
  server.database.prepare("UPDATE content_blocks SET korean = ? WHERE id = ?").run(korean, blockId);
const today = async () => (await server.post("shell/getHomeDashboard")).json().result;

describe("the lines of a round", () => {
  it("were heard, have a clip, and come with everything that the page needs", async () => {
    const [blockId] = await server.heardLesson(["“우산이 문 옆에 있어요.”"]);
    const round = await server.round();
    expect(round).toEqual({
      speed: "slow",
      more: 0,
      language: "en",
      id: expect.any(String),
      place: 0,
      isShown: false,
      lines: [
        {
          blockId,
          contentItemId: "lesson:1",
          lessonTitle: "Lesson 1",
          korean: "“우산이 문 옆에 있어요.”",
          translation: null,
          clip: expect.objectContaining({ state: "ready", audioUrl: expect.stringMatching(/^\/audio\/\w+\.mp3$/) }),
        },
      ],
    });
    // The number of each time is the number of the word, not of a token of Reading.
    expect(round.lines[0].clip.timings.map(({ surface, tokenIndex }: any) => [tokenIndex, surface])).toEqual([
      [0, "우산이"],
      [1, "문"],
      [2, "옆에"],
      [3, "있어요"],
    ]);
  });

  it("are five of all lessons, by chance, from few words to many, and nothing is asked for them", async () => {
    await server.heardLesson(LINES.slice(0, 6));
    await server.heardLesson(LINES.slice(6));
    const rounds = [];
    for (let count = 0; count < 12; count += 1) {
      rounds.push(await server.round());
    }
    for (const round of rounds) {
      const counts = koreanOf(round).map((korean) => korean.split(" ").length);
      expect(counts).toHaveLength(5);
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
      expect(new Set(koreanOf(round)).size).toBe(5);
      expect(round.more).toBe(5);
    }
    expect(new Set(rounds.map((round) => koreanOf(round).join())).size).toBeGreaterThan(1);
    expect(new Set(rounds.flatMap((round) => round.lines.map((line: any) => line.contentItemId))).size).toBe(2);
    expect(server.speak).not.toHaveBeenCalled();
    expect(askClaude).not.toHaveBeenCalled();
  });

  it("do not come again in the next round, also not as a copy", async () => {
    await server.heardLesson(LINES.slice(0, 7));
    await server.heardLesson(LINES.slice(0, 7));
    const first = await server.round();
    expect(first.more).toBe(2);
    const second = await server.round(first.lines.map(({ blockId }: any) => blockId));
    expect([...koreanOf(first), ...koreanOf(second)].sort()).toEqual(LINES.slice(0, 7).sort());
    expect(second.more).toBe(5);
  });

  it("are only three when there are only three, and none without any", async () => {
    expect(await server.round()).toMatchObject({ speed: "slow", lines: [], more: 0, language: "en" });
    expect((await today()).hasLinesToBuild).toBe(false);
    await server.heardLesson(LINES.slice(0, 3));
    expect((await server.round()).lines).toHaveLength(3);
    expect((await today()).hasLinesToBuild).toBe(true);
  });

  it.each<[string, () => Promise<unknown> | unknown]>([
    ["that nobody heard", async () => server.say(server.lesson([LINES[0]!])[0]!)],
    ["without a clip", () => server.hear(server.lesson([LINES[0]!])[0]!)],
    ["with a clip in the other speed only", () => server.heardLesson([LINES[0]!], "normal")],
    ["with two words", () => server.heardLesson(["비가 와요."])],
    ["with equal words", () => server.heardLesson(["네 네 네"])],
    [
      "whose file is gone",
      async () => {
        await server.heardLesson([LINES[0]!]);
        for (const file of readdirSync(server.audioDirectory)) rmSync(path.join(server.audioDirectory, file));
      },
    ],
    [
      "with only a clip that the player has to slow down",
      () => {
        server.hear(server.lesson([LINES[0]!])[0]!);
        writeFileSync(path.join(server.audioDirectory, "hd.mp3"), "sound");
        server.database
          .prepare(
            `INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at)
             VALUES (?, 'azure', 'ko-KR-Hyunsu:DragonHDLatestNeural', 'hd.mp3', '[]', 1, 1)`,
          )
          .run(createHash("sha256").update(LINES[0]!).digest("hex"));
      },
    ],
    ["that was edited and has no new clip", async () => edit((await server.heardLesson([LINES[0]!]))[0]!, LINES[1]!)],
    [
      "that was deleted",
      async () => {
        await server.heardLesson([LINES[0]!]);
        server.database.prepare("DELETE FROM content_library_items").run();
      },
    ],
  ])("never have one %s", async (_name, prepare) => {
    await prepare();
    expect((await server.round()).lines).toEqual([]);
    expect((await today()).hasLinesToBuild).toBe(false);
  });

  it("have a line with a clip of the voice from before", async () => {
    await server.heardLesson([LINES[0]!]);
    server.database.prepare("UPDATE speech_clips SET voice = 'ko-KR-HyunsuNeural rate-25%'").run();
    expect(koreanOf(await server.round())).toEqual([LINES[0]]);
  });

  it("have the new text of an edited line when it has a clip", async () => {
    const [blockId] = await server.heardLesson([LINES[0]!]);
    edit(blockId!, LINES[1]!);
    await server.say(blockId!);
    expect(koreanOf(await server.round())).toEqual([LINES[1]]);
  });

  it("have the speed of the settings", async () => {
    await server.heardLesson([LINES[0]!], "normal");
    await server.post("settings/saveReadingPreferences", { speed: "normal" });
    expect(await server.round()).toMatchObject({ speed: "normal", lines: [{ korean: LINES[0] }] });
  });

  it("have each text once: the copy with English, or else the one that was heard last", async () => {
    const [first] = await server.heardLesson([LINES[0]!, LINES[1]!]);
    const [second, last] = await server.heardLesson(["우산이  문 옆에 있어요.", LINES[1]!]);
    expect((await server.round()).lines.map(({ blockId }: any) => blockId).sort()).toEqual([second, last].sort());

    server.database
      .prepare("INSERT INTO line_english (block_id, korean, english, model_id, created_at) VALUES (?, ?, 'The umbrella.', 'm', 1)")
      .run(first, LINES[0]);
    const { lines } = await server.round();
    expect(lines.find(({ blockId }: any) => blockId === first)).toMatchObject({ translation: "The umbrella." });
    expect(lines).toHaveLength(2);
  });
});

describe("the clip of a line in a round", () => {
  it("is made once in the other speed", async () => {
    const [blockId] = await server.heardLesson([LINES[0]!]);
    const clip = await server.clip(blockId!, LINES[0]!, "normal");
    expect(clip.state).toBe("ready");
    expect(clip.timings).toHaveLength(4);
    expect(await server.clip(blockId!, LINES[0]!, "normal")).toEqual({ ...clip, fromCache: true });
    expect(server.speak.mock.calls.map(([, speed]) => speed)).toEqual(Array(3).fill("normal"));
  });

  it("has the old text after an edit, and is never made from the new one", async () => {
    const [blockId] = await server.heardLesson([LINES[0]!]);
    const before = await server.clip(blockId!, LINES[0]!);
    edit(blockId!, LINES[1]!);
    const saved = await server.clip(blockId!, LINES[0]!);
    expect(saved).toEqual({ ...before, fromCache: true });
    expect(await server.clip(blockId!, LINES[0]!, "normal")).toMatchObject({
      state: "unavailable",
      failureMessage: "This line was changed.",
    });
    server.database.prepare("DELETE FROM content_blocks").run();
    expect(await server.clip(blockId!, LINES[0]!, "normal")).toMatchObject({
      failureMessage: "This sentence is not in the lesson any more.",
    });
    expect(server.speak).not.toHaveBeenCalled();
  });

  it("is made again when its file is gone", async () => {
    const [blockId] = await server.heardLesson([LINES[0]!]);
    for (const file of readdirSync(server.audioDirectory)) rmSync(path.join(server.audioDirectory, file));
    expect((await server.clip(blockId!, LINES[0]!)).state).toBe("ready");
    expect(server.speak).toHaveBeenCalledTimes(3);
  });
});

describe("no clip can be made", () => {
  it("without a key: the reason", async () => {
    const other = await createListenServer({ services: { getVoiceKey: () => null } });
    const [blockId] = other.lesson([LINES[0]!]);
    const reading = (await other.post("reading/ensureBlockAudio", { blockId, speed: "slow" })).json().result;
    const clip = await other.clip(blockId!, LINES[0]!);
    expect(clip.state).toBe("unavailable");
    expect(clip.failureMessage).toBe(reading.failureMessage);
    await other.close();
  });
});

describe("a whole round", () => {
  it("changes only the row of the round, and asks nobody", async () => {
    await server.heardLesson(LINES);
    const others = () => ({ ...server.tables(), listen_rounds: null });
    const before = others();
    const first = await server.round();
    for (const { clip } of first.lines) {
      expect((await server.inject({ url: clip.audioUrl })).statusCode).toBe(200);
    }
    await server.round(first.lines.map(({ blockId }: any) => blockId));
    await today();
    expect(others()).toEqual(before);
    expect(server.speak).not.toHaveBeenCalled();
    expect(askClaude).not.toHaveBeenCalled();
  });
});
