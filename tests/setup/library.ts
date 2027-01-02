import { vi } from "vitest";

import type { LibraryLesson } from "../../packages/domain/src/contracts/content-library.js";

import { pretendServer } from "./pretend-server.js";

/** A lesson in the list. Without a place it was never opened. */
export const libraryLesson = (id: string, title: string, change: Partial<LibraryLesson> = {}): LibraryLesson => ({
  id,
  title,
  sourceType: "article",
  isSong: false,
  difficulty: 1,
  difficultyBadge: "초급",
  provenanceLabel: "Article paste",
  provenanceDetail: "Pasted from the learner clipboard.",
  createdAt: 1,
  blockCount: 30,
  place: null,
  ...change,
});

export const place = (sentenceNumber: number, lastReadAt = 1, isFinished = false) => ({
  sentenceNumber,
  lastReadAt,
  isFinished,
});

export const sentence = (number: number, korean: string) => ({
  id: `s${number}`,
  korean,
  romanization: null,
  tokens: null,
  annotations: {},
  difficulty: 1,
  sourceType: "article",
  audioOffset: null,
  sentenceOrdinal: number,
  createdAt: 1,
});

/** A server with these lessons. Every lesson has the same three sentences. */
export function libraryServer(lessons: LibraryLesson[], change: Record<string, (input: any) => unknown> = {}) {
  const sentences = ["첫 문장.", "둘째 문장.", "셋째 문장."];
  const list = { lessons };
  const server = pretendServer({
    "content/listLibraryItems": () => list.lessons,
    /** Without Korean, so a search finds only names. A test of the lines gives its own. */
    "content/listLines": () => ({ language: "en", lines: [], words: [] }),
    "content/getContentBlocks": () => sentences.map((korean, index) => sentence(index + 1, korean)),
    "content/deleteContent": (id: string) => {
      list.lessons = list.lessons.filter((lesson) => lesson.id !== id);
      return { deletedId: id };
    },
    "reading/getReadingSession": (id: string) => ({
      contentItemId: id,
      itemTitle: list.lessons.find((lesson) => lesson.id === id)?.title ?? "A new lesson",
      provenanceLabel: "",
      provenanceDetail: "",
      squares: true,
      keepPlaying: true,
      blocks: sentences.map((korean, index) => ({
        id: `s${index + 1}`,
        contentItemId: id,
        korean,
        romanization: null,
        audioOffset: null,
        sentenceOrdinal: index + 1,
        tokens: korean.split(" ").map((surface, tokenIndex) => ({ index: tokenIndex, surface })),
      })),
      progress: { activeBlockId: "s2", playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null },
    }),
    "reading/saveReadingProgress": () => null,
    "reading/flushExposureLog": () => ({ written: 0 }),
    ...change,
  });
  return { ...server, list, asked: (method: string) => server.requests.filter((request) => request.method === method) };
}

/** jsdom has no width of its own. */
export function pretendWindow({ isPhone }: { isPhone: boolean }) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: isPhone && query.includes("max-width: 640px"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
