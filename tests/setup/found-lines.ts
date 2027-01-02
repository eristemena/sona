import { screen } from "@testing-library/react";

import type { KnownWord } from "../../packages/domain/src/content/word-search.js";

import { libraryLesson, place } from "./library.js";

/** Invented lessons, in the order of the list: the last read one first. */
export const LESSONS = [
  libraryLesson("song:1", "냉장고 속 우산 - Team Dubu", { isSong: true, place: place(3, 90, true) }),
  libraryLesson("talk:2", "Small talk", { sourceType: "generated", place: place(28, 80) }),
  libraryLesson("rain:3", "Rain in my shoes", { place: place(2, 70) }),
  libraryLesson("cat:4", "A quiet street", { createdAt: 9 }),
  libraryLesson("cat:5", "A quiet street", { createdAt: 86_400_000 * 40, sourceType: "srt", provenanceDetail: "podcast.srt" }),
];

const SONG = ["비가 와요", "우산이 있어요", "우산을 여기에 넣었어요", "우산은 차가워요", "집에 가요", "우산은  차가워요", "내 우산", "우산만 있어요"];
export const LINES: Record<string, Array<string | [korean: string, text: string]>> = {
  "song:1": SONG,
  "talk:2": [["제 우산 못 봤어요?", "Have you not seen my umbrella?"], "저는 매운 음식을 못 먹어요.", "같이 먹을까요?", "새우산이 좋아요."],
  "rain:3": ["우산도 없이 갔어요.", "빵을 먹었어요.", "물을 먹으면 돼요.", "이미 먹었지만 배고파요.", "안 먹어요."],
  "cat:4": ["고양이가 자요."],
  "cat:5": ["고양이는 작아요."],
};

export const linesAnswer = (lessons = LINES, words: KnownWord[] = []) => ({
  language: "en",
  lines: Object.entries(lessons).flatMap(([lessonId, lines]) =>
    lines.map((line, index) => ({
      lessonId,
      number: index + 1,
      korean: typeof line === "string" ? line : line[0],
      text: typeof line === "string" ? null : line[1],
    })),
  ),
  words,
});

/** A lesson as the reading page gets it. */
export const session = (id: string) => ({
  contentItemId: id,
  language: "en",
  itemTitle: LESSONS.find((lesson) => lesson.id === id)?.title ?? "",
  provenanceLabel: "",
  provenanceDetail: "",
  squares: true,
  keepPlaying: true,
  speed: "slow",
  blocks: LINES[id]!.map((line, index) => {
    const korean = typeof line === "string" ? line : line[0];
    return {
      id: `s${index + 1}`,
      contentItemId: id,
      korean,
      romanization: null,
      audioOffset: null,
      sentenceOrdinal: index + 1,
      tokens: korean.match(/[가-힣]+/g)!.map((surface, tokenIndex) => ({ index: tokenIndex, surface })),
    };
  }),
  progress: { activeBlockId: "s1", playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null },
});

/** The title of the lines, with the lines under each lesson: "number Korean [marks] translation". */
export function shownLines() {
  const section = screen.queryByRole("heading", { level: 2, name: / with / })?.closest("section");
  const title = section?.querySelector("h2")?.textContent;
  const groups = [...(section?.querySelectorAll("h3") ?? [])].map((name) => ({
    name: name.textContent,
    kind: name.nextElementSibling!.textContent,
    lines: [...name.parentElement!.parentElement!.querySelectorAll("li")].map((row) => row.textContent!.replace(/\s+/g, " ").trim()),
    marks: [...name.parentElement!.parentElement!.querySelectorAll("li [data-found]")].map((mark) => mark.textContent),
    button: name.parentElement!.parentElement!.querySelector("button")?.textContent ?? null,
  }));
  return { title, groups };
}
export const nameRows = () => screen.queryAllByRole("link", { name: /^Open / }).map((row) => row.getAttribute("title"));
export const count = () => screen.getByRole("heading", { level: 1 }).textContent;
export const spoken = () => document.querySelector("[data-count]")!.textContent;
