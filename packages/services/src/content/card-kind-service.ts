import type { SqliteCardWordTypeRepository, UnnamedCard } from "@sona/data/sqlite/card-word-type-repository";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import type { CardKindsSnapshot } from "@sona/domain/content/card-kinds";

import type { ClaudeText } from "../providers/claude-text.js";
import { CardWorkRunner } from "./card-work-runner.js";

interface CardKindServiceOptions {
  cardWordTypes: SqliteCardWordTypeRepository;
  settingsRepository: Pick<SqliteSettingsRepository, "getCardKindsWork" | "saveCardKindsWork">;
  text: Pick<ClaudeText, "writeCardKinds">;
  now?: () => number;
}

/** Finds the kind and the basic form for the cards from before Sona asked for them, after one tap. */
export class CardKindService {
  private readonly runner: CardWorkRunner<object, UnnamedCard>;

  constructor(private readonly options: CardKindServiceOptions) {
    const { cardWordTypes, now, settingsRepository, text } = options;
    this.runner = new CardWorkRunner({
      read: () => settingsRepository.getCardKindsWork(),
      save: (work, savedAt) => settingsRepository.saveCardKindsWork(work, savedAt),
      listMissing: () => cardWordTypes.listMissing(),
      write: async (cards) => {
        const named = await text.writeCardKinds(cards);
        cardWordTypes.add(cards.flatMap(({ id }, index) => (named[index] ? [{ id, type: named[index] }] : [])), Date.now());
      },
      now,
    });
  }

  getSnapshot(): CardKindsSnapshot {
    const { cardWordTypes } = this.options;
    return { all: cardWordTypes.countCards(), missing: cardWordTypes.listMissing().length, work: this.runner.getWork() };
  }

  start(): CardKindsSnapshot {
    this.runner.start({});
    return this.getSnapshot();
  }

  close(): CardKindsSnapshot {
    this.runner.close();
    return this.getSnapshot();
  }

  /** Only for tests. */
  whenDone(): Promise<void> {
    return this.runner.whenDone();
  }
}
