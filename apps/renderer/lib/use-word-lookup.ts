"use client";

import { useRef, useState } from "react";

import {
  buildGrammarDetails,
  createLookupUnavailableResult,
  type AddToDeckResult,
  type WordLookupResult,
} from "@sona/domain/content";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import { countOthers, type KnownWord } from "@sona/domain/content/word-search";
import type { WordType } from "@sona/domain/content/word-type";
import type { WordStudyStatus } from "@sona/domain/contracts/content-review";
import type { WindowSona } from "@sona/domain/contracts/window-sona";

import { addKnownWord, currentLines } from "./lesson-lines";
import { explainError, NOT_READY_MESSAGE } from "./web-api";

const GRAMMAR_EXPLANATION_FALLBACK =
  "Sona could not explain the grammar right now.";

export interface LookupTarget {
  anchorElement: HTMLElement;
  blockId: string;
  sentenceContext: string;
  token: string;
  tokenIndex: number;
}

function getReadingApi(): WindowSona["reading"] | null {
  if (typeof window === "undefined" || typeof window.sona === "undefined") {
    return null;
  }

  return window.sona.reading;
}

function getReviewApi(): WindowSona["review"] | null {
  if (typeof window === "undefined" || typeof window.sona === "undefined") {
    return null;
  }

  return window.sona.review;
}

/** The other lines with a word, for "In 5 other lines". */
export interface OtherLines {
  /** What the Library looks for. */
  word: string;
  count: number;
}

/** `textOf` gives the saved translation of a line. The note then shows it, so one line has one text everywhere. */
export function useWordLookup(
  language: MeaningLanguage,
  textOf: (blockId: string) => string | undefined = () => undefined,
  lineOf?: (blockId: string) => KnownWord["lines"][number],
) {
  const [target, setTarget] = useState<LookupTarget | null>(null);
  const [result, setResult] = useState<WordLookupResult | null>(null);
  /** Counted once, with the answer. In an open note the number does not change. */
  const [others, setOthers] = useState<OtherLines | null>(null);
  /** Null: the word has none. Undefined: it can still come, so its place stays free until the note closes. */
  const [wordType, setWordType] = useState<WordType | null | undefined>(null);
  /** The note opened without it. */
  const [isWordTypeLate, setIsWordTypeLate] = useState(false);
  // Kept apart from the result, so a reason is never saved on a card.
  const [grammarFailure, setGrammarFailure] = useState<string | null>(null);
  const [isGrammarHidden, setIsGrammarHidden] = useState(false);
  const [studyStatus, setStudyStatus] = useState<WordStudyStatus | null>(null);
  const [addToDeckResult, setAddToDeckResult] =
    useState<AddToDeckResult | null>(null);
  /** Add to deck or Undo did not work. */
  const [actionFailure, setActionFailure] = useState<string | null>(null);
  const [isLoadingLookup, setIsLoadingLookup] = useState(false);
  const [isLoadingGrammar, setIsLoadingGrammar] = useState(false);
  const [isAddingToDeck, setIsAddingToDeck] = useState(false);
  const [isClearingKnown, setIsClearingKnown] = useState(false);
  const requestIdRef = useRef(0);
  /** The one from when the note opened. The text of an open note does not change. */
  const lineText = useRef<string | undefined>(undefined);

  const withLineText = (answer: WordLookupResult): WordLookupResult =>
    lineText.current && answer.modelId ? { ...answer, sentenceTranslation: lineText.current } : answer;

  /** The word search knows this basic form from now on. */
  function remember({ blockId, token }: LookupTarget, type: WordType) {
    addKnownWord({
      word: token,
      basicForm: type.basicForm,
      kind: type.kind,
      lines: lineOf ? [lineOf(blockId)] : [],
    });
  }

  function countOtherLines({ blockId, sentenceContext, token }: LookupTarget, type: WordType | null | undefined) {
    const { index } = currentLines();
    if (!index || !lineOf) {
      return null;
    }
    const word = type?.basicForm ?? token;
    const count = countOthers(word, { lessonId: lineOf(blockId).lessonId, korean: sentenceContext }, index);
    return count > 0 ? { word, count } : null;
  }

  async function openLookup(input: LookupTarget) {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    lineText.current = textOf(input.blockId);

    setTarget(input);
    setResult(null);
    setOthers(null);
    setWordType(null);
    setStudyStatus(null);
    setAddToDeckResult(null);
    setGrammarFailure(null);
    setActionFailure(null);
    setIsGrammarHidden(false);
    setIsLoadingGrammar(false);
    setIsAddingToDeck(false);
    setIsLoadingLookup(true);

    const readingApi = getReadingApi();
    if (!readingApi) {
      setResult({
        ...createLookupUnavailableResult(input.token),
        sentenceTranslation: NOT_READY_MESSAGE,
      });
      setIsLoadingLookup(false);
      return;
    }

    const word = {
      blockId: input.blockId,
      token: input.token,
      tokenIndex: input.tokenIndex,
      sentenceContext: input.sentenceContext,
      language,
    };
    let lookupResult: WordLookupResult;
    try {
      lookupResult = await readingApi.lookupWord(word);
    } catch (error) {
      const unavailable = createLookupUnavailableResult(input.token);
      lookupResult = {
        ...unavailable,
        sentenceTranslation: explainError(
          error,
          unavailable.sentenceTranslation,
        ),
      };
    }

    // An answer from before has no line yet. Without one the note is still good, so a failure says nothing.
    const lateWordType =
      lookupResult.wordType === undefined
        ? readingApi.ensureWordType(word).catch(() => null)
        : null;

    // Also without an explanation the word can go to the deck.
    const nextStudyStatus = await readingApi
      .getWordStudyStatus({
        blockId: input.blockId,
        canonicalForm: lookupResult.canonicalForm || input.token,
        surface: input.token,
      })
      .catch(() => null);

    if (requestIdRef.current !== requestId) {
      return;
    }
    if (lookupResult.wordType) {
      remember(input, lookupResult.wordType);
    }
    setResult(withLineText(lookupResult));
    setOthers(countOtherLines(input, lookupResult.wordType));
    setWordType(lookupResult.wordType);
    setIsWordTypeLate(lookupResult.wordType === undefined);
    setStudyStatus(nextStudyStatus);
    setIsLoadingLookup(false);

    const found = await lateWordType;
    if (found) {
      remember(input, found);
    }
    if (found && requestIdRef.current === requestId) {
      setWordType(found);
    }
  }

  async function requestGrammarExplanation() {
    if (!target || isLoadingGrammar) {
      return;
    }

    const requestId = requestIdRef.current;
    const readingApi = getReadingApi();
    if (!readingApi) {
      setGrammarFailure(NOT_READY_MESSAGE);
      return;
    }

    setIsLoadingGrammar(true);
    setGrammarFailure(null);
    try {
      const grammarResult = await readingApi.explainGrammar({
        blockId: target.blockId,
        token: target.token,
        tokenIndex: target.tokenIndex,
        sentenceContext: target.sentenceContext,
        language,
        ...(result?.canonicalForm
          ? { canonicalForm: result.canonicalForm }
          : {}),
      });
      if (requestIdRef.current === requestId) {
        setResult(withLineText(grammarResult));
        if (grammarResult.wordType) {
          remember(target, grammarResult.wordType);
        }
        // Only into a place that is still free.
        setWordType((current) => (current === undefined ? (grammarResult.wordType ?? undefined) : current));
      }
    } catch (error) {
      if (requestIdRef.current === requestId) {
        setGrammarFailure(explainError(error, GRAMMAR_EXPLANATION_FALLBACK));
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoadingGrammar(false);
      }
    }
  }

  async function addToDeck() {
    // Without a status the server decides.
    if (
      !target ||
      isAddingToDeck ||
      (studyStatus && studyStatus.eligibility !== "eligible")
    ) {
      return;
    }

    const requestId = requestIdRef.current;
    const isOpen = () => requestIdRef.current === requestId;
    setActionFailure(null);
    const readingApi = getReadingApi();
    if (!readingApi) {
      setActionFailure(NOT_READY_MESSAGE);
      return;
    }

    setIsAddingToDeck(true);

    // Without an answer the card stays empty, and the learner can fill it in.
    const explained = result?.modelId ? result : null;
    try {
      const addResult = await readingApi.addToDeck({
        blockId: target.blockId,
        token: target.token,
        canonicalForm: result?.canonicalForm ?? target.token,
        sentenceContext: target.sentenceContext,
        meaning: explained?.meaning ?? null,
        grammarPattern: explained?.pattern ?? null,
        grammarDetails: explained && buildGrammarDetails(explained, language),
        romanization: explained?.romanization ?? null,
        sentenceTranslation: explained?.sentenceTranslation ?? null,
        language,
      });

      if (!isOpen()) {
        return;
      }
      if (addResult.reviewCardId) {
        setAddToDeckResult(addResult);
        return;
      }

      // Nothing was saved. The word can be known since the note opened, and then the note says so.
      const nextStudyStatus = await readingApi
        .getWordStudyStatus({
          blockId: target.blockId,
          canonicalForm: result?.canonicalForm || target.token,
          surface: target.token,
        })
        .catch(() => null);
      if (!isOpen()) {
        return;
      }
      if (nextStudyStatus && nextStudyStatus.eligibility !== "eligible") {
        setStudyStatus(nextStudyStatus);
      } else {
        setActionFailure(addResult.message);
      }
    } catch (error) {
      if (isOpen()) {
        setActionFailure(explainError(error, "This word was not saved."));
      }
    } finally {
      if (isOpen()) {
        setIsAddingToDeck(false);
      }
    }
  }

  async function clearKnownStatus() {
    if (
      !target ||
      !result ||
      !studyStatus ||
      studyStatus.eligibility !== "known-word" ||
      isClearingKnown
    ) {
      return;
    }

    const readingApi = getReadingApi();
    const reviewApi = getReviewApi();
    if (!readingApi || !reviewApi) {
      return;
    }

    setIsClearingKnown(true);
    setActionFailure(null);
    const requestId = requestIdRef.current;

    try {
      await reviewApi.clearKnownWord({
        // In a lesson from cards, this is the word of the card.
        canonicalForm:
          studyStatus.canonicalForm || result.canonicalForm || target.token,
        reviewCardId: studyStatus.reviewCardId,
      });

      const nextStudyStatus = await readingApi.getWordStudyStatus({
        blockId: target.blockId,
        canonicalForm: result.canonicalForm || target.token,
        surface: target.token,
      });
      if (requestIdRef.current === requestId) {
        setStudyStatus(nextStudyStatus);
      }
    } catch (error) {
      if (requestIdRef.current === requestId) {
        setActionFailure(explainError(error, "Undo did not work."));
      }
    } finally {
      setIsClearingKnown(false);
    }
  }

  function dismissLookup() {
    requestIdRef.current += 1;
    setTarget(null);
    setResult(null);
    setStudyStatus(null);
    setAddToDeckResult(null);
    setGrammarFailure(null);
    setActionFailure(null);
    setIsLoadingLookup(false);
    setIsLoadingGrammar(false);
    setIsAddingToDeck(false);
  }

  return {
    target,
    result,
    others,
    wordType,
    isWordTypeLate,
    /** Why there is no answer for this word. */
    lookupFailure:
      result && !result.modelId ? result.sentenceTranslation : null,
    grammarFailure,
    isGrammarHidden,
    toggleGrammar: () => setIsGrammarHidden((isHidden) => !isHidden),
    actionFailure,
    studyStatus,
    addToDeckResult,
    isOpen: Boolean(target),
    isLoadingLookup,
    isLoadingGrammar,
    isAddingToDeck,
    isClearingKnown,
    openLookup,
    retryLookup: () => (target ? openLookup(target) : undefined),
    addToDeck,
    clearKnownStatus,
    requestGrammarExplanation,
    dismissLookup,
  };
}
