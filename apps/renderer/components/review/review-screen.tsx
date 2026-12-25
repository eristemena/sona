'use client'

import { useEffect, useRef } from 'react'

import { useReviewKeys } from '../../lib/use-review-keys'
import { useReviewSession } from '../../lib/use-review-session'
import { useReviewSentenceAudio } from '../../lib/use-review-sentence-audio'
import { useKnownWordOnboarding } from '../../lib/use-known-word-onboarding'
import { usePageTitle } from '../../lib/use-page-title'
import { Button } from '../ui/button'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { KnownWordOnboarding } from './known-word-onboarding'
import { ReviewCard } from './review-card'
import { ReviewRatingGrid } from './review-rating-grid'

export function ReviewScreen() {
  usePageTitle('Review')
  const {
    status: onboardingStatus,
    isLoading: isLoadingOnboarding,
    isCompleting: isCompletingOnboarding,
    message: onboardingMessage,
    errorMessage: onboardingErrorMessage,
    completeSeedPack,
  } = useKnownWordOnboarding()
  const {
    snapshot,
    currentCard,
    cardsCompleted,
    sessionCardTotal,
    hasCompletedSession,
    isLoading,
    errorMessage,
    isFlipped,
    isEditing,
    isSubmitting,
    isSavingDetails,
    isUpdatingKnownWord,
    submissionMessage,
    failure,
    undoKnownWord,
    revealAnswer,
    startEditing,
    stopEditing,
    markCurrentCardKnown,
    saveCardDetails,
    submitRating,
    undoMarkKnownWord,
    reload,
  } = useReviewSession();
  const {
    audioRef,
    canReplay,
    failureMessage: sentenceAudioMessage,
    replay,
  } = useReviewSentenceAudio(currentCard, isFlipped);

  const progressValue =
    sessionCardTotal > 0
      ? Math.min(100, (cardsCompleted / sessionCardTotal) * 100)
      : 0;
  const dueCount = snapshot?.dueCount ?? 0;
  const isBusy = isSubmitting || isSavingDetails || isUpdatingKnownWord;
  const canRate = isFlipped && !isEditing && !isBusy;
  const isWaitingForCards = !currentCard && !hasCompletedSession;

  useReviewKeys({
    onOpen: currentCard && !isFlipped ? revealAnswer : null,
    onRate: canRate ? (rating) => void submitRating(rating) : null,
  });

  // The keys work at once, and space never presses a button of the card before.
  const answerRef = useRef<HTMLDivElement | null>(null);
  const revealRef = useRef<HTMLButtonElement | null>(null);
  const currentCardId = currentCard?.front.id;
  useEffect(() => {
    if (currentCardId && !isEditing) {
      (isFlipped ? answerRef : revealRef).current?.focus({
        preventScroll: true,
      });
    }
  }, [currentCardId, isEditing, isFlipped]);

  if (isWaitingForCards && errorMessage) {
    return (
      <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
        <h1 className="title mb-5">Review</h1>
        <LoadError message={errorMessage} onRetry={() => void reload()} />
      </section>
    )
  }

  const undoButton = undoKnownWord ? (
    <Button
      disabled={isBusy || isEditing}
      onClick={() => void undoMarkKnownWord()}
      variant="plain"
    >
      Undo
    </Button>
  ) : null

  const message =
    failure && failure.place !== 'form' ? (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ErrorMessage help={failure.help}>{failure.text}</ErrorMessage>
        {failure.place === 'undo' ? undoButton : null}
      </div>
    ) : submissionMessage ? (
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3" role="status">
        <p>{submissionMessage}</p>
        {undoButton}
      </div>
    ) : null

  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-end justify-between gap-6">
        <div>
          <h1 className="title">Review</h1>
          <p className="text-(--soft)">
            {dueCount === 1 ? '1 card is ready' : `${dueCount} cards are ready`}
          </p>
        </div>
        {sessionCardTotal > 0 ? (
          <div className="flex w-[45%] max-w-[420px] items-center gap-4">
            <div
              aria-label="Session progress"
              aria-valuemax={sessionCardTotal}
              aria-valuemin={0}
              aria-valuenow={cardsCompleted}
              className="h-1.5 flex-1 border-b border-(--line)"
              role="progressbar"
            >
              <div className="h-full bg-(--red)" style={{ width: `${progressValue}%` }} />
            </div>
            <p className="font-semibold">
              {cardsCompleted} / {sessionCardTotal}
            </p>
          </div>
        ) : null}
      </header>

      {!isLoadingOnboarding ? (
        <KnownWordOnboarding
          isCompleting={isCompletingOnboarding}
          onComplete={completeSeedPack}
          status={onboardingStatus}
        />
      ) : null}
      {onboardingErrorMessage ? (
        <ErrorMessage help="Try again.">{onboardingErrorMessage}</ErrorMessage>
      ) : onboardingMessage ? (
        <p role="status">{onboardingMessage}</p>
      ) : null}

      {isLoading && isWaitingForCards ? <Loading className="sheet h-[380px]" /> : null}

      {hasCompletedSession || (!isLoading && !currentCard) ? (
        <div className="sheet px-5 py-10 tablet:px-11 tablet:py-14">
          <h2 className="section-title">
            {hasCompletedSession ? describeEnd(sessionCardTotal) : 'No words to review now.'}
          </h2>
          <p className="mt-2 text-(--soft)">
            {hasCompletedSession
              ? 'The next cards come when it is time for them.'
              : 'Words that you add while reading come here.'}
          </p>
          {message ? <div className="mt-6 border-t border-(--gridlo) pt-4">{message}</div> : null}
        </div>
      ) : null}

      {currentCard ? (
        <>
          <ReviewCard
            answerRef={answerRef}
            audioFailure={sentenceAudioMessage}
            canReplaySentenceAudio={canReplay}
            card={currentCard}
            formFailure={
              failure?.place === 'form' ? <ErrorMessage help={failure.help}>{failure.text}</ErrorMessage> : null
            }
            isBusy={isBusy}
            isEditing={isEditing}
            isFlipped={isFlipped}
            isMarkingKnown={isUpdatingKnownWord}
            isSavingDetails={isSavingDetails}
            message={message}
            onCancelEdit={stopEditing}
            onEdit={startEditing}
            onFlip={revealAnswer}
            onMarkKnown={markCurrentCardKnown}
            onReplaySentenceAudio={replay}
            onSaveDetails={saveCardDetails}
            revealRef={revealRef}
          />
          <ReviewRatingGrid disabled={!canRate} onRate={(rating) => void submitRating(rating)} />
          {/* Its own player for each card, so the sound stops with the card. */}
          <audio key={currentCardId} ref={audioRef} preload="none" />
        </>
      ) : null}
    </section>
  )
}

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

function describeEnd(count: number): string {
  return count === 1 ? 'One word done.' : `${NUMBER_WORDS[count - 1] ?? count} words done.`
}
