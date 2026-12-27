import type { FoundLine, SqliteLineBreakdownRepository } from "@sona/data/sqlite/line-breakdown-repository";
import {
  isTooLongToBreakDown,
  type BreakdownAnswer,
  type BreakdownResult,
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

/** What Claude wrote, and if a line has it. */
interface Written {
  result: BreakdownResult;
  isSaved: boolean;
}

/** Shows how one line is built. Claude is asked only after a tap, and once for all equal lines of a lesson. */
export class LineBreakdownService {
  /** What Claude writes now. Another tap waits for the same answer, so nothing is paid twice. */
  private readonly writing = new Map<string, Promise<Written>>();

  constructor(private readonly options: LineBreakdownServiceOptions) {}

  /** `again`: a new one takes the place of the saved one, when it is good. */
  async ensure(blockId: string, language: MeaningLanguage, again = false): Promise<BreakdownAnswer> {
    const { lineTexts, repository, text } = this.options;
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

    // Nothing waits between this look and the new entry, so two taps can never both ask, also on two equal lines.
    const name = JSON.stringify([language, line.contentItemId, korean, meaning]);
    let writing = this.writing.get(name);
    if (!writing) {
      writing = this.write(blockId, { ...line, meaning }, language).finally(() => this.writing.delete(name));
      this.writing.set(name, writing);
    }
    const written = await writing;
    if (repository.find(blockId, language)?.korean !== korean) {
      return { kind: "changed" };
    }
    // The line that asked was changed in the meantime, and this equal one was not.
    written.isSaved ||= repository.save(blockId, { korean, meaning }, language, written.result, text.modelId);
    // With another meaning, or none after "Clear", nothing was saved, but the answer still fits its Korean.
    return toAnswer({ korean, meaning }, written.result.isGood ? written.result.breakdown : "nothing");
  }

  private async write(blockId: string, line: LineToBreakDown, language: MeaningLanguage): Promise<Written> {
    const { repository, text } = this.options;
    const result = await text.writeBreakdown(line, language);
    return { result, isSaved: repository.save(blockId, line, language, result, text.modelId) };
  }
}

const toAnswer = (
  { korean, meaning }: Pick<LineToBreakDown, "korean" | "meaning">,
  breakdown: ShownBreakdown,
): BreakdownAnswer =>
  breakdown === "nothing" ? { kind: "nothing", korean, meaning } : { kind: "breakdown", korean, meaning, breakdown };
