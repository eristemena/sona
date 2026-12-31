import type { MissingCard, SqliteCardTextRepository } from "@sona/data/sqlite/card-text-repository";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import type { CardTextsSnapshot } from "@sona/domain/content/card-texts";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import type { ClaudeText } from "../providers/claude-text.js";
import { CardWorkRunner } from "./card-work-runner.js";

interface CardTextServiceOptions {
  cardTexts: SqliteCardTextRepository;
  settingsRepository: Pick<SqliteSettingsRepository, "getCardTextsWork" | "saveCardTextsWork">;
  text: Pick<ClaudeText, "modelId" | "writeCardTexts">;
  now?: () => number;
}

/** Writes the texts of the cards that miss a language, after one tap. */
export class CardTextService {
  private readonly runner: CardWorkRunner<{ language: MeaningLanguage }, MissingCard>;

  constructor(private readonly options: CardTextServiceOptions) {
    const { cardTexts, now, settingsRepository, text } = options;
    this.runner = new CardWorkRunner({
      read: () => settingsRepository.getCardTextsWork(),
      save: (work, savedAt) => settingsRepository.saveCardTextsWork(work, savedAt),
      listMissing: ({ language }) => cardTexts.listMissing(language),
      write: async (cards, { language }) => {
        const texts = await text.writeCardTexts(cards, language);
        const good = cards.flatMap(({ id, sentence }, index) => (texts[index] ? [{ id, sentence, texts: texts[index] }] : []));
        cardTexts.fill(language, good, text.modelId);
      },
      now,
    });
  }

  getSnapshot(): CardTextsSnapshot {
    return { ...this.options.cardTexts.count(), work: this.runner.getWork() };
  }

  start(language: MeaningLanguage): CardTextsSnapshot {
    this.runner.start({ language });
    return this.getSnapshot();
  }

  close(): CardTextsSnapshot {
    this.runner.close();
    return this.getSnapshot();
  }

  /** Only for tests. */
  whenDone(): Promise<void> {
    return this.runner.whenDone();
  }
}
