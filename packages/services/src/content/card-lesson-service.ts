import {
  CARD_LESSON_DIFFICULTY,
  CARD_LESSON_LOST_AFTER_MS,
  CARD_LESSON_SENTENCES,
  chooseCardWords,
  FEWEST_CARD_WORDS,
  fewestWordsInLesson,
  pickCardTexts,
  type AskedLanguage,
  type CardLessonRequest,
  type CardLessonState,
  type CardSentences,
  type CardWord,
  type CardWordChoice,
  type RefusedSentences,
  type RequiredDifficultyLevel,
  type ReviewedCard,
} from "@sona/domain/content";
import { localJsSegmenter } from "@sona/domain/tokenizer/local-js-segmenter";
import type { SqliteCardLessonRepository } from "@sona/data/sqlite/card-lesson-repository";
import type { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";

import type { GeneratedContentService } from "./generated-content-service.js";
import { PaidLimitError } from "../limits/paid-limit.js";
import { ClaudeError } from "../providers/claude-error.js";
import type { ClaudeText } from "../providers/claude-text.js";

/** For all requests of one lesson together. */
const LESSON_LIMIT_MS = 120_000;
const TRIES = 2;
/** How many known words Claude gets, and how many that the learner saw often. */
const EASY_WORDS = 100;

interface CardLessonServiceOptions {
  repository: SqliteCardLessonRepository;
  contentRepository: Pick<SqliteContentLibraryRepository, "cardTexts" | "countDueReviewCards">;
  settingsRepository: Pick<SqliteSettingsRepository, "findLanguage" | "getRoundSize" | "getStudyKoreanLevel">;
  drafts: Pick<GeneratedContentService, "createFromCards">;
  text: Pick<ClaudeText, "writeCardSentences" | "checkCardSentences">;
  now?: () => number;
}

/** One answer of Claude, with only the links that are good. */
interface Answer extends CardSentences {
  wordCount: number;
  /** Null when the level was refused, or not checked because there are too few words. */
  level: RequiredDifficultyLevel | null;
  /** Why the level was refused. */
  levelProblem?: string;
}

/** The words are not the ones that the page shows. */
export class CardWordsChangedError extends Error {
  constructor() {
    super("Your cards have changed. Reload the page.");
  }
}

/** The sentences were not good enough. */
class CardSentencesError extends Error {}

/** Makes one lesson at a time from the words that were just reviewed. It goes on when the page is closed. */
export class CardLessonService {
  private readonly now: () => number;
  private work: Promise<void> = Promise.resolve();

  constructor(private readonly options: CardLessonServiceOptions) {
    this.now = options.now ?? (() => Date.now());
  }

  getCardWords(language?: AskedLanguage): CardWordChoice {
    const { contentRepository, repository, settingsRepository } = this.options;
    return {
      words: chooseCardWords(this.listCards(language), repository.getLastRoundStart()),
      nextRoundSize: Math.min(contentRepository.countDueReviewCards(this.now()), settingsRepository.getRoundSize()),
      language: settingsRepository.findLanguage(language),
    };
  }

  getState(): CardLessonState {
    const state = this.options.repository.getState();
    return state.status === "making" && this.now() - state.startedAt > CARD_LESSON_LOST_AFTER_MS
      ? { status: "failed", message: "Sona stopped before the lesson was ready.", canTryAgainNow: true }
      : state;
  }

  /** Answers at once. A second start while a lesson is made changes nothing. */
  start(reviewCardIds: string[], language?: AskedLanguage): CardLessonState {
    const state = this.getState();
    if (state.status === "making") {
      return state;
    }

    const cards = this.listCards(language);
    const words = [...new Set(reviewCardIds)].flatMap((id) => cards.find(({ reviewCardId }) => reviewCardId === id) ?? []);
    if (words.length < FEWEST_CARD_WORDS) {
      throw new CardWordsChangedError();
    }

    const making: CardLessonState = { status: "making", startedAt: this.now() };
    this.options.repository.saveState(making);
    this.work = this.finish(words);
    return making;
  }

  /** With the meanings in this language, or in the other one. */
  private listCards(asked: AskedLanguage | undefined): ReviewedCard[] {
    const { contentRepository, repository, settingsRepository } = this.options;
    const cards = repository.listReviewedCards();
    const sides = contentRepository.cardTexts.find(cards.map(({ reviewCardId }) => reviewCardId));
    const wanted = asked ? settingsRepository.findLanguage(asked) : null;
    return cards.map((card) => {
      const { language, meaning } = pickCardTexts(sides.get(card.reviewCardId)!, wanted);
      return { ...card, meaning, language };
    });
  }

  close(): CardLessonState {
    if (this.getState().status === "failed") {
      this.options.repository.saveState({ status: "none" });
    }
    return this.getState();
  }

  /** Only for tests: when the lesson is made, or not. */
  whenDone(): Promise<void> {
    return this.work;
  }

  /** Never throws, because nobody waits for it. */
  private async finish(words: CardWord[]): Promise<void> {
    let state: CardLessonState;
    try {
      state = { status: "ready", contentItemId: await this.make(words) };
    } catch (error) {
      state = toFailure(error);
    }

    try {
      this.options.repository.saveState(state);
    } catch (error) {
      // The server stops. The state is then too old later, and says so.
      console.error("The state of the lesson from cards was not saved.", error);
    }
  }

  private async make(words: CardWord[]): Promise<string> {
    const { drafts, repository, settingsRepository } = this.options;
    const answer = await this.ask({
      words,
      level: settingsRepository.getStudyKoreanLevel(),
      easyWords: [
        ...new Set([...repository.listKnownWords(EASY_WORDS), ...repository.listOftenSeenWords(EASY_WORDS)]),
      ],
    });

    const draft = drafts.createFromCards({
      cardWords: words.map(({ word }) => word),
      sentences: answer.sentences,
      requestedDifficulty: CARD_LESSON_DIFFICULTY,
      validatedDifficulty: answer.level,
    });
    return repository.saveLesson({
      draft,
      words,
      marks: answer.links.map(({ inSentence, sentenceIndex, wordIndex }) => ({
        blockId: draft.blocks[sentenceIndex]!.id,
        word: inSentence,
        position: wordIndex + 1,
      })),
    }).id;
  }

  /** The best of at most two answers. */
  private async ask(request: CardLessonRequest): Promise<Answer & { level: RequiredDifficultyLevel }> {
    const signal = AbortSignal.timeout(LESSON_LIMIT_MS);
    const wordCount = request.words.length;
    let best: (Answer & { level: RequiredDifficultyLevel }) | null = null;
    let reason: unknown;
    let refused: RefusedSentences | null = null;

    for (let count = 1; count <= TRIES; count += 1) {
      let answer: Answer;
      try {
        answer = await this.askOnce(request, refused, signal);
      } catch (error) {
        // Another try would most likely fail too.
        reason = error;
        break;
      }

      const { level, sentences } = answer;
      if (answer.wordCount < fewestWordsInLesson(wordCount)) {
        reason = new CardSentencesError(`Only ${answer.wordCount} of the ${wordCount} words fit in the sentences.`);
      } else if (level === null) {
        reason = new CardSentencesError("The sentences did not fit your level.");
      } else {
        const empty = findEmpty(answer).length;
        if (
          !best ||
          answer.wordCount > best.wordCount ||
          (answer.wordCount === best.wordCount && empty < findEmpty(best).length)
        ) {
          best = { ...answer, level };
        }
        if (answer.wordCount === wordCount && empty === 0 && isGoodCount(sentences)) {
          break;
        }
      }
      refused = { sentences, problems: findProblems(answer, request) };
    }

    if (!best) {
      throw reason;
    }
    return best;
  }

  private async askOnce(
    request: CardLessonRequest,
    refused: RefusedSentences | null,
    signal: AbortSignal,
  ): Promise<Answer> {
    const { text } = this.options;
    const wordCount = request.words.length;
    const written = await text.writeCardSentences(request, refused, signal);
    const links = keepWholeWords(written);
    const found = countWords(links);
    if (found < fewestWordsInLesson(wordCount)) {
      // The check can only take words away.
      return { ...written, links, wordCount: found, level: null };
    }

    const { isSameWord, level } = await text.checkCardSentences(request, { ...written, links }, signal);
    const good = links.filter((_, index) => isSameWord[index]);
    return {
      ...written,
      links: good,
      wordCount: countWords(good),
      level: level.validatedDifficulty,
      ...(level.validatedDifficulty === null && { levelProblem: level.explanation }),
    };
  }
}

const countWords = (links: CardSentences["links"]) => new Set(links.map(({ wordIndex }) => wordIndex)).size;

/** The numbers of the sentences without a card word, from 1. */
const findEmpty = ({ links, sentences }: CardSentences) =>
  sentences.flatMap((_, index) => (links.some(({ sentenceIndex }) => sentenceIndex === index) ? [] : [index + 1]));

/** What Claude must do better in the second try. */
function findProblems(answer: Answer, { words }: CardLessonRequest): string[] {
  const { levelProblem, links, sentences } = answer;
  const empty = findEmpty(answer);
  const missing = words.filter((_, index) => !links.some(({ wordIndex }) => wordIndex === index));
  return [
    ...(levelProblem ? [levelProblem] : []),
    ...(missing.length > 0
      ? [
          `No sentence has these card words in its list, or they have another meaning there: ${missing.map(({ word }) => word).join(", ")}.`,
        ]
      : []),
    ...(empty.length > 0 ? [`These sentences have no card word: ${empty.join(", ")}.`] : []),
    ...(isGoodCount(sentences) ? [] : [`There were ${sentences.length} sentences, not ${CARD_LESSON_SENTENCES}.`]),
  ];
}

const isGoodCount = (sentences: string[]) => Math.abs(sentences.length - CARD_LESSON_SENTENCES) <= 1;

/** Each link must be one whole word of its sentence, as Reading divides it. One word belongs to one card. */
function keepWholeWords({ links, sentences }: CardSentences): CardSentences["links"] {
  const words = sentences.map((sentence) => new Set(localJsSegmenter.tokenize(sentence)));
  return links.filter(
    ({ inSentence, sentenceIndex, wordIndex }) =>
      // -1 is a word that no card has.
      wordIndex >= 0 &&
      // It is taken out, so the same word cannot come twice.
      words[sentenceIndex]!.delete(inSentence),
  );
}

function toFailure(error: unknown): CardLessonState {
  if (error instanceof ClaudeError || error instanceof PaidLimitError) {
    return { status: "failed", message: error.message, canTryAgainNow: false };
  }
  if (error instanceof CardSentencesError) {
    return { status: "failed", message: error.message, canTryAgainNow: true };
  }
  console.error("The lesson from cards was not made.", error);
  return { status: "failed", message: "Something went wrong in Sona.", canTryAgainNow: true };
}
