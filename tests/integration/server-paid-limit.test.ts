import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPaidLimit } from "../../packages/services/src/limits/paid-limit.js";
import { claudeAnswer } from "../setup/claude.js";
import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const MINUTE = 60_000;
const SENTENCE = "오늘은 날씨가 좋아요.";
const LIMIT = /^You reached the limit for new AI and audio requests\. Try again in (60 minutes|1 minute)\.$/;
let now = 0;
let paid = 0;
let server: Awaited<ReturnType<typeof createTestServer>>;
let count: () => void;

/** The three tries of one clip count as one. */
const spoken = new Set<string>();
const speak = vi.fn(async (...input: Parameters<typeof pretendSpeak>) => {
  if (!spoken.has(input[0])) paid += 1;
  spoken.add(input[0]);
  return pretendSpeak(...input);
});

/** Answers each of the four text jobs, by the form that it asks for. */
const claude = vi.fn(async (url: unknown, init?: RequestInit) => {
  if (!String(url).endsWith("/v1/messages")) {
    return Response.json({ id: "claude-sonnet-5-6", type: "model" });
  }
  paid += 1;
  const { properties } = JSON.parse(String(init?.body)).output_config.format.schema;
  if (properties.sentences) {
    return claudeAnswer({ sentences: ["하나예요.", "둘이에요.", "셋이에요.", "넷이에요.", "다섯이에요."] });
  }
  if (properties.validationOutcome) {
    return claudeAnswer({ validationOutcome: "accepted", validatedDifficulty: 1, explanation: "ok" });
  }
  return claudeAnswer({
    surface: "날씨가", meaning: "weather", romanization: "", pattern: "", register: "",
    sentence_translation: "Nice weather.", ...(properties.grammarExplanation && { grammarExplanation: "A note." }),
  });
});

beforeEach(async () => {
  now = 0;
  paid = 0;
  spoken.clear();
  vi.stubGlobal("fetch", async () => Response.json({}));
  count = createPaidLimit(() => now);
  server = await createTestServer(undefined, undefined, {
    services: { getVoiceKey: () => "test", speech: { speak }, getTextKey: () => "test", claude: { fetch: claude as unknown as typeof fetch }, countPaidCall: count },
  });
});
afterEach(async () => {
  await server.close();
  vi.unstubAllGlobals();
});

async function lesson(text = SENTENCE) {
  const { result } = (await server.post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).json();
  const blockId: string = result.blocks[0].id;
  return { blockId, word: { blockId, token: "날씨가", tokenIndex: 1, sentenceContext: text } };
}
/** Uses all but `left` of the 100 of this hour. */
function use(left: number, already = 0) {
  for (let call = already; call < 100 - left; call += 1) {
    count();
  }
}

describe("the limit on paid requests", () => {
  it("allows 100 in an hour and 300 in a day", () => {
    const one = createPaidLimit(() => now);
    for (let hour = 0; hour < 3; hour += 1) {
      now = hour * 60 * MINUTE;
      for (let call = 0; call < 100; call += 1) {
        one();
      }
      expect(one).toThrow(hour < 2 ? "Try again in 60 minutes." : "Try again in 22 hours.");
    }
    now = 24 * 60 * MINUTE;
    expect(one).not.toThrow();
  });

  it("counts each new request, and not the saved ones or the key test", async () => {
    use(6);
    const { blockId, word } = await lesson();

    await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" }); // 1, with its word times
    await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" });
    await server.post("reading/lookupWord", word); // 2
    await server.post("reading/lookupWord", word);
    await server.post("settings/validateVoiceKey");
    await server.post("settings/validateTextKey");
    await server.post("settings/previewVoice"); // 3
    const generated = await server.post("content/generatePracticeSentences", { topic: "coffee", sentenceCount: 5, difficulty: 1 }); // 4 and 5
    expect(generated.json().result.ok).toBe(true);

    expect(paid).toBe(5);
    expect(count).not.toThrow(); // 6
    expect(count).toThrow();
  });

  it("sends nothing at the limit, says when to try again, and saves no failure", async () => {
    use(0);
    const { blockId, word } = await lesson();
    const card = (await server.post("reading/addToDeck", { blockId, token: "날씨가", canonicalForm: "날씨", sentenceContext: SENTENCE })).json().result;

    for (const [method, input] of [
      ["reading/ensureBlockAudio", { blockId, speed: "slow" }],
      ["reading/ensureWordAudio", { blockId, tokenIndex: 1 }],
      ["reading/lookupWord", word],
      ["reading/explainGrammar", word],
      ["review/ensureSentenceAudio", { reviewCardId: card.reviewCardId }],
      ["settings/previewVoice", undefined],
    ] as const) {
      const response = await server.post(method, input);
      expect(response.statusCode, method).toBe(429);
      expect(response.json().error.message, method).toMatch(LIMIT);
    }
    const generated = (await server.post("content/generatePracticeSentences", { topic: "coffee", sentenceCount: 5, difficulty: 1 })).json().result;
    expect(generated).toMatchObject({ ok: false, reason: "provider-unavailable" });
    expect(generated.message).toMatch(LIMIT);

    expect(paid).toBe(0);
    expect(server.database.prepare("SELECT * FROM speech_clips").all()).toEqual([]);

    now = 60 * MINUTE;
    expect((await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" })).json().result.state).toBe("ready");
    expect((await server.post("reading/lookupWord", word)).json().result.meaning).toBe("weather");
  });

  it("does not stop saved clips, saved words and reviews", async () => {
    const { blockId, word } = await lesson();
    await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" });
    await server.post("reading/explainGrammar", word);
    await server.post("reading/addToDeck", { blockId, token: "날씨가", canonicalForm: "날씨", sentenceContext: SENTENCE });
    use(0, paid);
    expect(count).toThrow();

    expect((await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" })).json().result.state).toBe("ready");
    expect((await server.post("reading/lookupWord", word)).json().result.meaning).toBe("weather");
    expect((await server.post("reading/explainGrammar", word)).json().result.grammarExplanation).toBe("A note.");
    const [card] = (await server.post("review/getQueue")).json().result.cards;
    const clip = await server.post("review/ensureSentenceAudio", { reviewCardId: card.front.id });
    expect(clip.json().result.state).toBe("ready");
    const other = await lesson("새로운 문장이에요.");
    expect((await server.post("reading/ensureBlockAudio", { blockId: other.blockId, speed: "slow" })).statusCode).toBe(429);
  });

  it("tries a clip that failed again, and asks once when two devices ask together", async () => {
    const { blockId } = await lesson();
    for (let one = 0; one < 3; one += 1) speak.mockResolvedValueOnce({ failure: "unreachable" });
    expect((await server.post("reading/ensureBlockAudio", { blockId, speed: "slow" })).json().result.state).not.toBe("ready");

    const both = await Promise.all([1, 2].map(() => server.post("reading/ensureBlockAudio", { blockId, speed: "slow" })));
    expect(both.map((response) => response.json().result.state)).toEqual(["ready", "ready"]);
    expect(paid).toBe(1);
  });
});
