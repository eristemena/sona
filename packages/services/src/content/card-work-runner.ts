import { CARDS_IN_REQUEST, NOT_GOOD_ANSWER, type CardWork } from "@sona/domain/content/card-work";

import { PaidLimitError } from "../limits/paid-limit.js";
import { ClaudeError } from "../providers/claude-error.js";

/** A text such as "Try again in 23 minutes" is wrong after this time. */
const REASON_IS_TRUE_FOR_MS = 60 * 60 * 1000;

interface CardWorkRunnerOptions<Job extends object, Card extends { id: string }> {
  read: () => { work: CardWork<Job>; savedAt: number };
  save: (work: CardWork<Job>, savedAt: number) => void;
  listMissing: (job: Job) => Card[];
  /** One request to Claude. It saves the good answers itself. */
  write: (cards: Card[], job: Job) => Promise<void>;
  now?: (() => number) | undefined;
}

/**
 * Lets Claude write something for all cards that miss it, after one tap: 10 cards in one request, one request after the
 * other. It goes on when the page is closed. It never starts or goes on by itself, because each request is paid.
 */
export class CardWorkRunner<Job extends object, Card extends { id: string }> {
  private readonly now: () => number;
  /** Of this server. A saved work without it was left by a server that stopped. */
  private isWriting = false;
  private work: Promise<void> = Promise.resolve();

  constructor(private readonly options: CardWorkRunnerOptions<Job, Card>) {
    this.now = options.now ?? (() => Date.now());
  }

  getWork(): CardWork<Job> {
    const { savedAt, work } = this.options.read();
    if (work.status === "writing" && !this.isWriting) {
      return { ...work, status: "stopped", reason: null };
    }
    return work.status === "stopped" && this.now() - savedAt >= REASON_IS_TRUE_FOR_MS ? { ...work, reason: null } : work;
  }

  /** Answers at once. A second start changes nothing, also for another job. */
  start(job: Job): void {
    if (!this.isWriting) {
      const ids = this.options.listMissing(job).map(({ id }) => id);
      if (ids.length > 0) {
        this.save({ ...job, status: "writing", total: ids.length, done: 0 });
        this.isWriting = true;
        this.work = this.run(job, ids);
      }
    }
  }

  /** The learner has read why it stopped. */
  close(): void {
    if (!this.isWriting) {
      this.save({ status: "none" });
    }
  }

  /** Only for tests: when nothing is written any more. */
  whenDone(): Promise<void> {
    return this.work;
  }

  /** Never throws, because nobody waits for it. */
  private async run(job: Job, ids: string[]): Promise<void> {
    const total = ids.length;
    /** A card that was deleted or got its text in the meantime needs nothing any more. */
    const listLeft = () => this.options.listMissing(job).filter(({ id }) => ids.includes(id));

    try {
      let reason: string | null = null;
      try {
        for (let start = 0; start < total; start += CARDS_IN_REQUEST) {
          const group = ids.slice(start, start + CARDS_IN_REQUEST);
          const cards = listLeft().filter(({ id }) => group.includes(id));
          if (cards.length > 0) {
            await this.options.write(cards, job);
          }
          this.save({ ...job, status: "writing", total, done: total - listLeft().length });
        }
      } catch (error) {
        reason = findReason(error);
      }

      const left = listLeft().length;
      this.save(
        left === 0
          ? { status: "none" }
          : { ...job, status: "stopped", total, done: total - left, reason: reason ?? NOT_GOOD_ANSWER },
      );
    } catch (error) {
      // The server stops. The saved work then says so at the next start.
      console.error("The work on the cards was not saved.", error);
    } finally {
      this.isWriting = false;
    }
  }

  private save(work: CardWork<Job>) {
    this.options.save(work, this.now());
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
