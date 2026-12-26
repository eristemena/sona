import type { LessonLine, SqliteLineEnglishRepository } from "@sona/data/sqlite/line-english-repository";
import { hasKorean } from "@sona/domain/content/korean-text";
import type { LineEnglish, LineEnglishRequest } from "@sona/domain/content/line-english";

import { ClaudeError } from "../providers/claude-error.js";
import type { ClaudeText } from "../providers/claude-text.js";

const LINES_IN_PART = 40;
const LETTERS_IN_PART = 1_500;
/** Of one tap. Also a film with 800 lines costs only so much at once. */
const MOST_PARTS = 3;
/** So many lines before and after a line help to understand it. */
const NEIGHBOURS = 10;
const LETTERS_OF_NEIGHBOUR = 200;

interface LineEnglishServiceOptions {
  repository: SqliteLineEnglishRepository;
  text: Pick<ClaudeText, "modelId" | "writeLineEnglish">;
}

/** Makes the English of the lines of a lesson, at the first time that the learner wants to see it. */
export class LineEnglishService {
  /** The lines that Claude writes now. Another tap waits for the same request, so nothing is paid twice. */
  private readonly writing = new Map<string, Promise<void>>();

  constructor(private readonly options: LineEnglishServiceOptions) {}

  /**
   * All English of the lesson, with the one of this line. Without it, asks Claude for the lines that have none. The
   * answer comes when this line is ready, and the others follow.
   */
  async ensure(blockId: string): Promise<LineEnglish[]> {
    const lines = this.options.repository.listLessonLines(blockId);
    const line = findLine(lines, blockId);
    if (line.english !== null || !hasKorean(line.korean)) {
      return withEnglish(lines);
    }

    if (!this.writing.has(nameOf(line))) {
      this.write(lines, line);
    }
    await this.writing.get(nameOf(line));

    const now = this.options.repository.listLessonLines(blockId);
    const { english, korean } = findLine(now, blockId);
    // After an edit in the meantime, there is nothing wrong with the answer of Claude.
    if (english === null && korean === line.korean) {
      throw new ClaudeError("failed");
    }
    return withEnglish(now);
  }

  /** Only for tests: every request has its answer. */
  async whenDone(): Promise<void> {
    await Promise.allSettled(this.writing.values());
  }

  private write(lines: LessonLine[], current: LessonLine) {
    const parts = cutIntoParts(
      lines.filter((line) => line.english === null && hasKorean(line.korean) && !this.writing.has(nameOf(line))),
    );
    const first = parts.findIndex((part) => part.includes(current));

    // At the same time. One after the other could need more time than the page waits.
    for (const part of [...parts.slice(first), ...parts.slice(0, first)].slice(0, MOST_PARTS)) {
      const names = part.map(nameOf);
      const written = this.writePart(lines, part).finally(() => names.forEach((name) => this.writing.delete(name)));
      names.forEach((name) => this.writing.set(name, written));
      // Only who waits for this part hears why it failed. The next tap on one of its lines asks again.
      written.catch(() => undefined);
    }
  }

  private async writePart(lines: LessonLine[], part: LessonLine[]): Promise<void> {
    const { repository, text } = this.options;
    const english = await text.writeLineEnglish(createRequest(lines, part));
    const good = part.flatMap(({ blockId, korean }, index) => {
      const written = english[index];
      return written ? [{ blockId, korean, english: written }] : [];
    });
    repository.save(good, text.modelId);
  }
}

/** With the Korean: an edited line is another line. */
const nameOf = ({ blockId, korean }: LessonLine) => `${blockId} ${korean}`;

function findLine(lines: LessonLine[], blockId: string): LessonLine {
  const line = lines.find((one) => one.blockId === blockId);
  if (!line) {
    throw new Error(`The line ${blockId} was not found.`);
  }
  return line;
}

const withEnglish = (lines: LessonLine[]): LineEnglish[] =>
  lines.flatMap(({ blockId, english, korean }) => (english === null ? [] : [{ blockId, korean, english }]));

const countLetters = (text: string) => text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;

/** A line that is too long for a part goes alone. */
function cutIntoParts(lines: LessonLine[]): LessonLine[][] {
  const parts: LessonLine[][] = [];
  let letters = 0;
  for (const line of lines) {
    const more = countLetters(line.korean);
    const part = parts.at(-1);
    if (part && part.length < LINES_IN_PART && letters + more <= LETTERS_IN_PART) {
      part.push(line);
      letters += more;
    } else {
      parts.push([line]);
      letters = more;
    }
  }
  return parts;
}

/** The lines of this part, with their neighbours only to read. */
function createRequest(lines: LessonLine[], part: LessonLine[]): LineEnglishRequest {
  const korean = lines.filter((line) => hasKorean(line.korean));
  const places = part.map((line) => korean.indexOf(line));

  for (let reach = NEIGHBOURS; ; reach -= 1) {
    const chosen = korean
      .filter((_, index) => places.some((place) => Math.abs(place - index) <= reach))
      .map((line) => {
        const isAsked = part.includes(line);
        return { korean: isAsked ? line.korean : line.korean.slice(0, LETTERS_OF_NEIGHBOUR), isAsked };
      });
    const letters = chosen.map((line) => (line.isAsked ? 0 : countLetters(line.korean)));
    // Many single lines in a long lesson have many neighbours. Then fewer of them, or the request gets expensive.
    if (letters.reduce((sum, count) => sum + count, 0) <= LETTERS_IN_PART) {
      return { lines: chosen };
    }
  }
}
