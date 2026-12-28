// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReviewScreen } from '../../apps/renderer/components/review/review-screen.js'
import type { WindowSona } from '../../packages/domain/src/contracts/window-sona.js'
import { reviewCalls } from '../setup/review-cards.js'

const playMock = vi.fn().mockResolvedValue(undefined);
const loadMock = vi.fn();

function installReviewWindowSona(failureMessage?: string) {
  const submitRating = vi.fn(async () => ({
    reviewCardId: "card-1",
    rating: "good" as const,
    fsrsGrade: 3 as const,
    reviewedAt: 1_716_530_000_000,
    nextDueAt: 1_716_616_400_000,
    fsrsState: "Review",
    scheduledDays: 2,
  }));
  const ensureSentenceAudio = vi.fn(async () => ({
    reviewCardId: "card-1",
    state: failureMessage ? ("unavailable" as const) : ("ready" as const),
    audioUrl: failureMessage ? null : "/tmp/review-sentence.mp3",
    modelId: "azure",
    voice: "ko-KR-Hyunsu",
    fromCache: false,
    failureMessage,
  }));

  window.sona = {
    shell: { getBootstrapState: vi.fn() },
    settings: {
      getThemePreference: vi.fn(),
      setThemePreference: vi.fn(),
      subscribeThemeChanges: vi.fn(() => () => undefined),
    },
    content: {
      listLibraryItems: vi.fn(),
      getContentBlocks: vi.fn(),
      importSrt: vi.fn(),
      createArticleFromPaste: vi.fn(),
      createArticleFromUrl: vi.fn(),
      generatePracticeSentences: vi.fn(),
      deleteContent: vi.fn(),
    },
    reading: {
      getReadingSession: vi.fn(),
      ensureBlockAudio: vi.fn(),
      lookupWord: vi.fn(),
      explainGrammar: vi.fn(),
      addToDeck: vi.fn(),
      getWordStudyStatus: vi.fn(),
      saveReadingProgress: vi.fn(),
      flushExposureLog: vi.fn(),
    },
    review: {
      getQueue: vi.fn(async () => ({
        generatedAt: 1_716_530_000_000,
        dueCount: 1,
        roundSize: 5,
        cards: [
          {
            front: {
              id: "card-1",
              surface: "천천히",
              dueAt: 1_716_520_000_000,
              fsrsState: "Review",
            },
            back: {
              meaning: "slowly",
              grammarPattern: "Adverbial pacing",
              grammarDetails: "Softens the tempo of the sentence.",
              romanization: "cheoncheonhi",
              sentenceContext: "오늘도 천천히 읽어요",
              sentenceTranslation: "Even today, I read slowly.",
              provenance: {
                sourceBlockId: "block-1",
                sourceContentItemId: "item-1",
                sentenceContextHash: "ctx-1",
              },
            },
            activationState: "active" as const,
          },
        ],
      })),
      ensureSentenceAudio,
      submitRating,
      updateCardDetails: vi.fn(),
      getKnownWordOnboardingStatus: vi.fn(),
      completeKnownWordOnboarding: vi.fn(),
      markKnownWord: vi.fn(),
      clearKnownWord: vi.fn(),
    },
  } as unknown as WindowSona;

  return { ensureSentenceAudio, submitRating };
}

describe('review card flip', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(playMock);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(loadMock);
  });

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks();
    playMock.mockClear();
    loadMock.mockClear();
  })

  it('reveals the answer side only after the learner flips the current card', async () => {
    const user = userEvent.setup()
    const { ensureSentenceAudio, submitRating } = installReviewWindowSona();

    render(<ReviewScreen {...reviewCalls()} />)

    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: '천천히' })).toBeInTheDocument()
    expect(screen.queryByText('slowly')).not.toBeInTheDocument()
    expect(screen.queryByText('cheon-cheon-hi')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Show the meaning/ }))

    expect(await screen.findByText('slowly')).toBeInTheDocument()
    expect(screen.getByText('Even today, I read slowly.')).toBeInTheDocument()
    expect(screen.getByText('cheon-cheon-hi')).toBeInTheDocument()
    expect(
      await screen.findByRole("button", { name: "Listen to the sentence" }),
    ).toBeInTheDocument();
    expect(ensureSentenceAudio).toHaveBeenCalledWith({
      reviewCardId: "card-1",
    });
    expect(playMock).toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: "Listen to the sentence" }),
    );
    expect(playMock).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /^Good/ }))
    expect(submitRating).toHaveBeenCalledWith(
      expect.objectContaining({
        reviewCardId: 'card-1',
        rating: 'good',
      }),
    )
  })

  it("says why there is no audio, and the card still works", async () => {
    const user = userEvent.setup();
    const reason = "The voice service has no key yet. You can still read the text.";
    installReviewWindowSona(reason);

    render(<ReviewScreen {...reviewCalls()} />);

    expect(
      await screen.findByRole("heading", { name: "Review" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "천천히" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Show the meaning/ }));

    expect(await screen.findByText("slowly")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Listen to the sentence" }),
    ).toBeDisabled();
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(playMock).not.toHaveBeenCalled();
  });
})