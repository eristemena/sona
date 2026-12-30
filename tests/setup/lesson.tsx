import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { ReadingView } from "../../apps/renderer/components/reading/reading-view";
import type { BreakdownAnswer, ShownBreakdown } from "../../packages/domain/src/content/breakdown.js";
import type { LessonCards, LineText, ReadingSessionSnapshot } from "../../packages/domain/src/content/index.js";
import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import type { KeepPlaying, SpeechSpeed } from "../../packages/domain/src/settings/study-preferences.js";
import { localJsSegmenter } from "../../packages/domain/src/tokenizer/local-js-segmenter.js";
import type { WindowSona } from "../../packages/domain/src/contracts/window-sona.js";
import { findPlay, pretendMedia } from "./media";

export const SENTENCES = ["첫 문장, 좋아요.", "둘째 문장이에요.", "셋째 문장이에요."];

export const writtenEnglish = (sentences: string[]): LineText[] =>
  sentences.map((korean, index) => ({ blockId: `s${index + 1}`, korean, text: `English ${index + 1}.` }));

interface LessonOptions {
  sentences?: string[];
  /** The words of each sentence that belong to a card, for a lesson from cards. */
  cardWords?: string[][];
  cards?: LessonCards;
  /** The saved English of each sentence. */
  english?: Array<string | null>;
  /** The saved breakdown of each sentence. */
  breakdowns?: Array<ShownBreakdown | null>;
  language?: MeaningLanguage;
  progress?: Partial<ReadingSessionSnapshot["progress"]>;
  squares?: boolean;
  /** The numbers of the sentences with a space before them. */
  spacesBefore?: number[];
  keepPlaying?: KeepPlaying;
  speed?: SpeechSpeed;
  /** The clips are made one by one, with `finishClip` or `failClip`. */
  isSlow?: boolean;
  /** The voice service gives this reason for these sentences. */
  failures?: Record<string, Error>;
}

/** Opens a lesson with a pretend voice. The ids of the sentences are s1, s2, s3... */
export async function openLesson(options: LessonOptions = {}) {
  const { breakdowns = [], cards, cardWords = [], english = [], failures = {}, isSlow = false, keepPlaying = true, language = "en", progress, sentences = SENTENCES, spacesBefore = [], speed = "slow", squares = true } = options;
  const media = pretendMedia();
  const waiting = new Map<string, { resolve: (clip: unknown) => void; reject: (error: Error) => void }>();
  const clipOf = (blockId: string) => ({
    blockId, state: "ready", audioUrl: `/audio/${blockId}.mp3`, durationMs: 1000, modelId: "m", voice: "v", fromCache: true, timings: [],
  });

  const reading = {
    getReadingSession: vi.fn(async () => ({
      contentItemId: "lesson",
      language,
      itemTitle: "The lesson",
      provenanceLabel: "",
      provenanceDetail: "",
      blocks: sentences.map((korean, index) => ({
        id: `s${index + 1}`,
        contentItemId: "lesson",
        korean,
        romanization: null,
        audioOffset: null,
        sentenceOrdinal: index + 1,
        tokens: localJsSegmenter.tokenize(korean).map((surface, tokenIndex) => ({ index: tokenIndex, surface })),
        ...(spacesBefore.includes(index + 1) && { startsParagraph: true as const }),
        ...(cardWords[index] && { cardWords: cardWords[index] }),
        ...(english[index] && { translation: english[index] }),
        ...(breakdowns[index] && { breakdown: breakdowns[index] }),
      })),
      ...(cards && { cards }),
      progress: { activeBlockId: "s1", playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null, ...progress },
      squares,
      keepPlaying,
      speed,
    })),
    ensureBlockAudio: vi.fn((blockId: string, _speed: SpeechSpeed): Promise<unknown> => {
      if (failures[blockId]) {
        return Promise.reject(failures[blockId]);
      }
      return isSlow
        ? new Promise((resolve, reject) => waiting.set(blockId, { resolve, reject }))
        : Promise.resolve(clipOf(blockId));
    }),
    /** Writes "English 1." for the first sentence, and so on. */
    ensureLineText: vi.fn(async (_blockId: string): Promise<LineText[]> => writtenEnglish(sentences)),
    /** A test says what Claude writes. */
    ensureBreakdown: vi.fn(async (_blockId: string, _language: MeaningLanguage, _again: boolean): Promise<BreakdownAnswer> => {
      throw new Error("No test breakdown.");
    }),
    ensureWordAudio: vi.fn(async ({ blockId, tokenIndex }: { blockId: string; tokenIndex: number }): Promise<unknown> => ({
      ...clipOf(blockId), audioUrl: `/audio/${blockId}-word-${tokenIndex}.mp3`,
    })),
    lookupWord: vi.fn(async ({ token }: { token: string }) => ({
      canonicalForm: token, surface: token, meaning: `meaning of ${token}`, romanization: "", pattern: "noun", register: "Polite",
      sentenceTranslation: "The sentence.", grammarExplanation: null as string | null, wordType: null, cacheState: "fresh", modelId: "m",
    })),
    explainGrammar: vi.fn(async ({ token }: { token: string }) => ({
      canonicalForm: token, surface: token, meaning: `meaning of ${token}`, romanization: "", pattern: "noun", register: "Polite",
      sentenceTranslation: "The sentence.", grammarExplanation: "The grammar.", wordType: null, cacheState: "fresh", modelId: "m",
    })),
    getWordStudyStatus: vi.fn(async (_word: unknown): Promise<unknown> => ({ eligibility: "eligible", reviewCardId: null })),
    addToDeck: vi.fn(),
    saveReadingProgress: vi.fn(async () => undefined),
    flushExposureLog: vi.fn(async () => ({ written: 0 })),
  };
  const saveReadingPreferences = vi.fn(async () => ({ squares, keepPlaying, speed }));
  const clearKnownWord = vi.fn(async () => ({}));
  window.sona = { reading, review: { clearKnownWord }, settings: { saveReadingPreferences } } as unknown as WindowSona;

  const user = userEvent.setup();
  const onEdit = vi.fn();
  const view = <ReadingView contentItemId="lesson" onBack={vi.fn()} onEdit={onEdit} />;
  const page = render(view);
  await findPlay();
  // The button can be there a moment before the page hears keys. This finishes the effects of React first.
  page.rerender(view);

  return {
    ...page,
    audio: page.container.querySelector("audio")!,
    clearKnownWord,
    asked: () => reading.ensureBlockAudio.mock.calls.map(([blockId]) => blockId),
    /** The number of the sentence that is the current one. */
    current: () => page.container.querySelector("[aria-current]")?.getAttribute("data-block-id"),
    finishClip: (blockId: string) => act(async () => waiting.get(blockId)!.resolve(clipOf(blockId))),
    failClip: (blockId: string, error: Error) => act(async () => waiting.get(blockId)!.reject(error)),
    media,
    onEdit,
    press: (name: string) => user.click(screen.getByRole("button", { name })),
    reading,
    saved: () => reading.saveReadingProgress.mock.calls.map(([place]: any[]) => [place.activeBlockId, place.playbackState, place.currentTimeMs]),
    saveReadingPreferences,
    user,
    yellow: () => page.container.querySelector("[data-highlighted]")?.getAttribute("aria-label") ?? null,
  };
}
