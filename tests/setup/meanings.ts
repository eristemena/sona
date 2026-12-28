import { readFileSync } from "node:fs";

import { vi } from "vitest";

import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import { wordsOfLine } from "../../packages/domain/src/content/breakdown.js";
import type { CardTexts } from "../../packages/domain/src/content/card-texts.js";
import { CLAUDE_KEY, claudeAnswer } from "./claude.js";
import { createTestServer, type TestServerOptions } from "./web-server.js";

// A page test has a window, and the client of Claude then refuses to start. In Sona it runs only on the server.
vi.mock("../../packages/services/node_modules/@anthropic-ai/sdk/index.mjs", async (importOriginal) => {
  const real = await importOriginal<{ default: new (options: object) => object }>();
  return {
    ...real,
    default: class extends real.default {
      constructor(options: object) {
        super({ ...options, dangerouslyAllowBrowser: true });
      }
    },
  };
});

export interface AskedItem {
  number: number;
  korean: string;
}

/** One request to the pretend Claude. */
export interface Asked {
  kind: "cards" | "lines" | "word" | "type" | "kinds" | "breakdown" | "other";
  language: MeaningLanguage;
  items: AskedItem[];
  question: string;
}

type Answer = Response | object | Promise<Response | object>;

const SENTENCES: Record<MeaningLanguage, string> = { en: "This is the good sentence.", id: "Ini kalimat yang bagus." };
const NOTES: Record<MeaningLanguage, string> = { en: "It is about the ending.", id: "Ini tentang akhiran kata itu." };
const POLITE: Record<MeaningLanguage, string> = { en: "polite", id: "sopan" };
export const meaningOf = (korean: string, language: MeaningLanguage) => `${language === "en" ? "meaning" : "arti"} ${korean}`;
const firstWord = (korean: string) => korean.match(/[\p{L}\p{N}]+/u)?.[0] ?? "";

export const lineOf = (question: string) => question.match(/^the line: (.+)$/m)![1]!;
export const meaningOfLine = (question: string) => question.match(/^Its meaning in \w+: (.+)$/m)![1]!;

/** The smallest breakdown that passes the checks, for each line: one row with all words. */
export function goodBreakdown(korean: string, meaning: string, language: MeaningLanguage, reason = NOTES[language]) {
  const words = wordsOfLine(korean);
  return {
    good: true,
    words: words.map((text) => ({ text, pieces: [{ text, kind: "word", fact: "none" }] })),
    verbs: [],
    rows: [{ meaning, inMeaning: true, korean: words.map((text) => ({ kind: "word", text })), missing: "no", reason }],
    note: "",
    exercise: false,
  };
}

/** What a good Claude says about the word of one card: a noun that is already its basic form. */
export const goodKind = ({ korean, number }: AskedItem) => ({
  number,
  word: korean,
  wordKind: "noun",
  basicForm: korean,
  basicMeaningEnglish: "",
  basicMeaningIndonesian: "",
});

/** What a good Claude writes for one card. */
export const goodCard = ({ korean, number }: AskedItem, language: MeaningLanguage) => ({
  number,
  word: korean,
  meaning: meaningOf(korean, language),
  pattern: `${language === "en" ? "ending" : "akhiran"} 요`,
  register: POLITE[language],
  explanation: NOTES[language],
  sentence: SENTENCES[language],
});

export function goodAnswer({ items, kind, language, question }: Asked): object {
  if (kind === "cards") {
    return { cards: items.map((item) => goodCard(item, language)) };
  }
  if (kind === "lines") {
    return {
      lines: items.map(({ korean, number }) => ({
        number,
        firstWord: firstWord(korean),
        [language === "en" ? "english" : "indonesian"]: `${SENTENCES[language]} (${number})`,
      })),
    };
  }
  if (kind === "kinds") {
    return { cards: items.map(goodKind) };
  }
  if (kind === "breakdown") {
    return goodBreakdown(lineOf(question), meaningOfLine(question), language);
  }
  const token = question.match(/Tapped token: (.+)/)![1]!;
  // The word is already its basic form, so the line is only the kind.
  const type = { wordKind: "noun", basicForm: token, basicMeaning: "" };
  if (kind === "type") {
    return type;
  }
  return {
    surface: token,
    meaning: meaningOf(token, language),
    romanization: "latin",
    pattern: "요",
    register: POLITE[language],
    sentence_translation: SENTENCES[language],
    ...(question.includes("grammarExplanation") && { grammarExplanation: NOTES[language] }),
    ...type,
  };
}

function read(body: any): Asked {
  // Only the breakdown sends it in parts.
  const system: string = typeof body.system === "string" ? body.system : body.system.map(({ text }: any) => text).join("");
  const question: string = body.messages[0].content;
  const kind = system.includes("side of Korean flashcards")
    ? "cards"
    : system.startsWith("You translate a Korean lesson")
      ? "lines"
      : system.includes("tapped word")
        ? "word"
        : system.includes("what kind of word each")
          ? "kinds"
        : system.includes("what kind of word")
          ? "type"
        : system.includes("how one Korean line is built")
          ? "breakdown"
          : "other";
  const language = /the Indonesian side|Write the Indonesian of each|The learner is Indonesian|The learner speaks Indonesian/.test(system) ? "id" : "en";
  const items = [...question.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, korean]) => ({ number: Number(number), korean: korean! }));
  return { kind, language, items, question };
}

const TEXTS: CardTexts = {
  meaning: "umbrella",
  grammarPattern: "noun + 이/가",
  grammarDetails: "polite register. 이/가 marks the subject.",
  sentenceTranslation: "The umbrella is good.",
};
/** Invented words, each another one. */
export const wordsOf = (count: number) => Array.from({ length: count }, (_, index) => `낱말${index + 1}`);

const SYLLABLES = [..."가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후"];
/** Invented words of whole Korean syllables, so each can have a kind. */
export const koreanWords = (count: number) => SYLLABLES.slice(0, count).map((syllable) => `낱말${syllable}`);

/** The real server with a pretend Claude. It answers in the asked language, or as `answerWith` says. */
export async function createMeanings(directory?: string, options: TestServerOptions = {}) {
  const requests: Asked[] = [];
  let answer: (asked: Asked) => Answer = goodAnswer;
  const server = await createTestServer(directory, undefined, {
    ...options,
    services: {
      getTextKey: () => CLAUDE_KEY,
      getVoiceKey: () => "test",
      claude: {
        fetch: vi.fn(async (_url: unknown, init?: RequestInit) => {
          const asked = read(JSON.parse(String(init?.body)));
          requests.push(asked);
          const given = await answer(asked);
          return given instanceof Response ? given : claudeAnswer(given);
        }) as unknown as typeof fetch,
      },
      ...options.services,
    },
  });
  const { cardKindService, cardTextService, contentRepository, readingSessionService } = server.services;
  const { database } = server;

  let lessons = database.prepare("SELECT COUNT(*) FROM content_library_items").pluck().get() as number;
  /** Saves a lesson and gives the ids of its lines. */
  function lesson(lines: string[]) {
    const id = `l${(lessons += 1)}`;
    database
      .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, 'x', 'x', ?, 'x', 'x', 1)")
      .run(id, `Lesson ${id}`, id);
    const blockIds = lines.map((_, index) => `${id}-${index + 1}`);
    lines.forEach((korean, index) =>
      database
        .prepare(
          `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
           VALUES (?, ?, ?, ?, 1, 'article', 1)`,
        )
        .run(blockIds[index], id, index + 1, korean),
    );
    return { id, blockIds };
  }

  let cards = 0;
  /** Saves a card for each word, as "Add to deck" does. Each is a bit older than the next one, so their order is sure. */
  function addCards(words: string[], texts: Partial<CardTexts> | null = TEXTS, language: MeaningLanguage = "en") {
    const { blockIds } = lesson(["문장이 좋아요."]);
    return words.map((word) => {
      const id = readingSessionService.addToDeck({
        blockId: blockIds[0]!,
        token: word,
        canonicalForm: word,
        sentenceContext: `${word} 좋아요.`,
        ...(texts && { ...TEXTS, ...texts }),
        language,
      }).reviewCardId!;
      const at = Date.now() - 1_000_000 + (cards += 1);
      database.prepare("UPDATE review_cards SET created_at = ?, due_at = ? WHERE id = ?").run(at, at, id);
      return id;
    });
  }

  const rowsOf = (table: string) => database.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();

  return {
    ...server,
    requests,
    lesson,
    addCards,
    rowsOf,
    /** Every row of the tables from before. */
    oldRows: () =>
      Object.fromEntries(
        ["review_cards", "review_events", "annotations", "line_english", "content_blocks", "known_words"].map((table) => [
          table,
          rowsOf(table),
        ]),
      ),
    answerWith: (next: (asked: Asked) => Answer) => void (answer = next),
    /** Each side of a card. */
    sides: (id: string) => contentRepository.cardTexts.find([id]).get(id)!,
    api: async <Result = any>(method: string, input?: unknown): Promise<Result> => {
      const response = await server.post(method, input);
      if (response.statusCode !== 200) {
        throw new Error(`${response.statusCode} ${response.body}`);
      }
      return response.json().result;
    },
    /** The tap, and all of its work. */
    async make(language: MeaningLanguage) {
      cardTextService.start(language);
      await cardTextService.whenDone();
      return cardTextService.getSnapshot();
    },
    /** The same for the kinds of the words. */
    async makeKinds() {
      cardKindService.start();
      await cardKindService.whenDone();
      return cardKindService.getSnapshot();
    },
  };
}

export type Meanings = Awaited<ReturnType<typeof createMeanings>>;

/** An answer that comes when the test says so. */
export function hold() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release };
}

export const MIGRATION = readFileSync("packages/data/src/sqlite/migrations/016_content_library_v5.sql", "utf8");
