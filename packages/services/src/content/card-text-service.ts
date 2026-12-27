import type { SqliteCardTextRepository } from "@sona/data/sqlite/card-text-repository";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import { CARDS_IN_REQUEST, NOT_GOOD_ANSWER, type CardTextsSnapshot, type CardTextsWork } from "@sona/domain/content/card-texts";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import { PaidLimitError } from "../limits/paid-limit.js";
import { ClaudeError } from "../providers/claude-error.js";
import type { ClaudeText } from "../providers/claude-text.js";

/** A text such as "Try again in 23 minutes" is wrong after this time. */
const REASON_IS_TRUE_FOR_MS = 60 * 60 * 1000;

interface CardTextServiceOptions {
  cardTexts: SqliteCardTextRepository;
  settingsRepository: Pick<SqliteSettingsRepository, "getCardTextsWork" | "saveCardTextsWork">;
  text: Pick<ClaudeText, "modelId" | "writeCardTexts">;
  now?: () => number;
}

/**
 * Writes the texts of the cards that miss a language, after one tap: 10 cards in one request, one request after the
 * other. It goes on when the page is closed. It never starts or goes on by itself, because each request is paid.
 */
export class CardTextService {
  private readonly now: () => number;
  /** Of this server. A saved work without it was left by a server that stopped. */
  private isWriting = false;
  private work: Promise<void> = Promise.resolve();

  constructor(private readonly options: CardTextServiceOptions) {
    this.now = options.now ?? (() => Date.now());
  }

  getSnapshot(): CardTextsSnapshot {
    return { ...this.options.cardTexts.count(), work: this.getWork() };
  }

  /** Answers at once. A second start changes nothing, also for the other language. */
  start(language: MeaningLanguage): CardTextsSnapshot {
    if (!this.isWriting) {
      const ids = this.options.cardTexts.listMissing(language).map(({ id }) => id);
      if (ids.length > 0) {
        this.save({ status: "writing", language, total: ids.length, done: 0 });
        this.isWriting = true;
        this.work = this.write(language, ids);
      }
    }
    return this.getSnapshot();
  }

  /** The learner has read why it stopped. */
  close(): CardTextsSnapshot {
    if (!this.isWriting) {
      this.save({ status: "none" });
    }
    return this.getSnapshot();
  }

  /** Only for tests: when nothing is written any more. */
  whenDone(): Promise<void> {
    return this.work;
  }

  private getWork(): CardTextsWork {
    const { savedAt, work } = this.options.settingsRepository.getCardTextsWork();
    if (work.status === "writing" && !this.isWriting) {
      return { ...work, status: "stopped", reason: null };
    }
    return work.status === "stopped" && this.now() - savedAt >= REASON_IS_TRUE_FOR_MS ? { ...work, reason: null } : work;
  }

  /** Never throws, because nobody waits for it. */
  private async write(language: MeaningLanguage, ids: string[]): Promise<void> {
    const { cardTexts, text } = this.options;
    const total = ids.length;
    /** A card that was deleted or typed in the meantime needs no text any more. */
    const listLeft = () => cardTexts.listMissing(language).filter(({ id }) => ids.includes(id));

    try {
      let reason: string | null = null;
      try {
        for (let start = 0; start < total; start += CARDS_IN_REQUEST) {
          const group = ids.slice(start, start + CARDS_IN_REQUEST);
          const cards = listLeft().filter(({ id }) => group.includes(id));
          if (cards.length > 0) {
            const texts = await text.writeCardTexts(cards, language);
            const good = cards.flatMap(({ id }, index) => (texts[index] ? [{ id, texts: texts[index] }] : []));
            cardTexts.fill(language, good, text.modelId);
          }
          this.save({ status: "writing", language, total, done: total - listLeft().length });
        }
      } catch (error) {
        reason = findReason(error);
      }

      const left = listLeft().length;
      this.save(
        left === 0
          ? { status: "none" }
          : { status: "stopped", language, total, done: total - left, reason: reason ?? NOT_GOOD_ANSWER },
      );
    } catch (error) {
      // The server stops. The saved work then says so at the next start.
      console.error("The work on the cards was not saved.", error);
    } finally {
      this.isWriting = false;
    }
  }

  private save(work: CardTextsWork) {
    this.options.settingsRepository.saveCardTextsWork(work, this.now());
  }
}

function findReason(error: unknown): string {
  if (error instanceof ClaudeError) {
    return error.reason === "failed" ? NOT_GOOD_ANSWER : error.message;
  }
  if (error instanceof PaidLimitError) {
    return error.message;
  }
  console.error("The texts of the cards were not made.", error);
  return "Something went wrong in Sona.";
}
