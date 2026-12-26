"use client";

import { useRef, useState } from "react";

import {
  createLookupUnavailableResult,
  type AddToDeckResult,
  type WordLookupResult,
} from "@sona/domain/content";
import type { WordStudyStatus } from "@sona/domain/contracts/content-review";
import type { WindowSona } from "@sona/domain/contracts/window-sona";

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

/** `englishOf` gives the saved English of a line. The note then shows it, so one line has one text everywhere. */
export function useWordLookup(englishOf: (blockId: string) => string | undefined = () => undefined) {
  const [target, setTarget] = useState<LookupTarget | null>(null);
  const [result, setResult] = useState<WordLookupResult | null>(null);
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
  const lineEnglish = useRef<string | undefined>(undefined);

  const withLineEnglish = (answer: WordLookupResult): WordLookupResult =>
    lineEnglish.current && answer.modelId ? { ...answer, sentenceTranslation: lineEnglish.current } : answer;

  async function openLookup(input: LookupTarget) {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    lineEnglish.current = englishOf(input.blockId);

    setTarget(input);
    setResult(null);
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

    let lookupResult: WordLookupResult;
    try {
      lookupResult = await readingApi.lookupWord({
        blockId: input.blockId,
        token: input.token,
        tokenIndex: input.tokenIndex,
        sentenceContext: input.sentenceContext,
      });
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

    // Also without an explanation the word can go to the deck.
    const nextStudyStatus = await readingApi
      .getWordStudyStatus({
        blockId: input.blockId,
        canonicalForm: lookupResult.canonicalForm || input.token,
        surface: input.token,
      })
      .catch(() => null);

    if (requestIdRef.current === requestId) {
      setResult(withLineEnglish(lookupResult));
      setStudyStatus(nextStudyStatus);
      setIsLoadingLookup(false);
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
        ...(result?.canonicalForm
          ? { canonicalForm: result.canonicalForm }
          : {}),
      });
      if (requestIdRef.current === requestId) {
        setResult(withLineEnglish(grammarResult));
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
        grammarDetails: buildGrammarDetails(explained),
        romanization: explained?.romanization ?? null,
        sentenceTranslation: explained?.sentenceTranslation ?? null,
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

function buildGrammarDetails(result: WordLookupResult | null): string | null {
  if (!result) {
    return null;
  }

  const registerDetail =
    result.register.trim().length > 0 ? `${result.register} register.` : null;
  const explanationDetail = result.grammarExplanation?.trim() || null;

  return (
    [registerDetail, explanationDetail]
      .filter((value): value is string => Boolean(value))
      .join(" ") || null
  );
}
