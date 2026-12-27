import type { FoundLine, SqliteLineBreakdownRepository } from "@sona/data/sqlite/line-breakdown-repository";
import {
  isTooLongToBreakDown,
  type BreakdownAnswer,
  type LineToBreakDown,
  type ShownBreakdown,
} from "@sona/domain/content/breakdown";
import { hasKorean } from "@sona/domain/content/korean-text";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import { ClaudeError } from "../providers/claude-error.js";
import type { ClaudeText } from "../providers/claude-text.js";
import type { LineTextService } from "./line-text-service.js";

interface LineBreakdownServiceOptions {
  repository: SqliteLineBreakdownRepository;
  lineTexts: Pick<LineTextService, "ensure">;
  text: Pick<ClaudeText, "modelId" | "writeBreakdown">;
}

/** Shows how one line is built. Claude is asked only after a tap, and once for each line. */
export class LineBreakdownService {
  /** What Claude writes now. Another tap waits for the same answer, so nothing is paid twice. */
  private readonly writing = new Map<string, Promise<BreakdownAnswer>>();

  constructor(private readonly options: LineBreakdownServiceOptions) {}

  /** `again`: a new one takes the place of the saved one, when it is good. */
  async ensure(blockId: string, language: MeaningLanguage, again = false): Promise<BreakdownAnswer> {
    const { lineTexts, repository } = this.options;
    const asked = repository.find(blockId, language);
    if (!asked) {
      return { kind: "changed" };
    }
    if (!hasKorean(asked.korean)) {
      throw new Error("A line without Korean has no breakdown.");
    }
    if (isTooLongToBreakDown(asked.korean)) {
      return { kind: "too-long" };
    }

    let line: FoundLine | null = asked;
    if (line.meaning === null) {
      try {
        await lineTexts.ensure(blockId, language);
      } catch (error) {
        if (repository.find(blockId, language)) {
          throw error;
        }
      }
      line = repository.find(blockId, language);
      if (line?.korean !== asked.korean) {
        return { kind: "changed" };
      }
    }

    const { breakdown, korean, meaning } = line;
    if (meaning === null) {
      throw new ClaudeError("failed");
    }
    if (breakdown && !again) {
      return toAnswer({ korean, meaning }, breakdown);
    }

    // Nothing waits between this look and the new entry, so two taps can never both ask.
    const name = `${language} ${blockId} ${korean}`;
    let written = this.writing.get(name);
    if (!written) {
      written = this.write(blockId, { ...line, meaning }, language).finally(() => this.writing.delete(name));
      this.writing.set(name, written);
    }
    return written;
  }

  private async write(blockId: string, line: LineToBreakDown, language: MeaningLanguage): Promise<BreakdownAnswer> {
    const { repository, text } = this.options;
    const result = await text.writeBreakdown(line, language);
    repository.save(blockId, line, language, result, text.modelId);
    // With another meaning, or none after "Clear", nothing was saved, but the answer still fits its Korean.
    return repository.find(blockId, language)?.korean === line.korean
      ? toAnswer(line, result.isGood ? result.breakdown : "nothing")
      : { kind: "changed" };
  }
}

const toAnswer = (
  { korean, meaning }: Pick<LineToBreakDown, "korean" | "meaning">,
  breakdown: ShownBreakdown,
): BreakdownAnswer =>
  breakdown === "nothing" ? { kind: "nothing", korean, meaning } : { kind: "breakdown", korean, meaning, breakdown };
