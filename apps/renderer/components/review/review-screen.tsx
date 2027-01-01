'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { closeFormStep, openFormStep, useIsFormStep } from '../../lib/address'
import { hasUnsavedText } from '../../lib/unsaved-text'
import { usePageTitle } from '../../lib/use-page-title'
import { useReviewKeys } from '../../lib/use-review-keys'
import { useReviewSentenceAudio } from '../../lib/use-review-sentence-audio'
import { useReviewSession } from '../../lib/use-review-session'
import { useSecondTap } from '../../lib/use-second-tap'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { KeyHint } from '../ui/key-hint'
import { KoreanText } from '../ui/korean-text'
import { Loading } from '../ui/loading'
import { Question } from '../ui/question'
import { ReviewCardBack } from './review-card-back'
import { ReviewCardForm } from './review-card-form'
import { ReviewCardFront } from './review-card-front'
import { ReviewEnd } from './review-end'
import { ReviewHeader } from './review-header'
import { ReviewRatingGrid } from './review-rating-grid'

interface ReviewScreenProps {
  /** The card of Today. Its answer is open. */
  firstOpenCardId?: string | null
  onAddLesson: () => void
  /** "From your cards", with the words of the round. */
  onMakeLesson: () => void
  onRead: (contentItemId: string) => void
  /** A round uses the full page. It has its own way back. */
  onRoundOpenChange: (isOpen: boolean) => void
  /** Back to Today. */
  onStop: () => void
}

export function ReviewScreen({
  firstOpenCardId = null,
  onAddLesson,
  onMakeLesson,
  onRead,
  onRoundOpenChange,
  onStop,
}: ReviewScreenProps) {
  usePageTitle('Cards')
  const session = useReviewSession(firstOpenCardId)
  const { cardsDone, cardsInRound, currentCard, dueCount, errorMessage, failure, isBusy, isEditing, isFlipped } =
    session
  const { audioRef, ...sound } = useReviewSentenceAudio(currentCard, isFlipped)
  /** What happens with new text after "Discard changes". */
  const [discard, setDiscard] = useState<(() => void) | null>(null)
  const isFormStep = useIsFormStep()

  const isRoundOpen = session.isLoading || currentCard !== null
  const canRate = isFlipped && !isEditing && !isBusy

  // Before the page is painted, so the menu does not show for a moment.
  useLayoutEffect(() => {
    onRoundOpenChange(isRoundOpen)
    return () => onRoundOpenChange(true)
  }, [isRoundOpen, onRoundOpenChange])

  useReviewKeys({
    onOpen: currentCard && !isFlipped ? session.revealAnswer : null,
    onRate: canRate ? (rating) => void session.submitRating(rating) : null,
  })

  const { stopEditing } = session
  useLayoutEffect(() => {
    if (isEditing && !isFormStep) {
      // Back in the browser, or a button of the form.
      stopEditing()
    } else if (!isEditing && isFormStep) {
      // The card is saved, or the learner came here with Forward or a refresh.
      closeFormStep()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, isFormStep])

  function startEditing() {
    setDiscard(null)
    session.startEditing()
    openFormStep()
  }
  /** Asks first when there is new text. */
  const leaveForm = (leave: () => void) => (hasUnsavedText() ? setDiscard(() => leave) : leave())
  const closeForm = () =>
    leaveForm(() => {
      setDiscard(null)
      closeFormStep()
    })

  // The keys work at once, and space never presses a button of the card before.
  const answerRef = useRef<HTMLParagraphElement | null>(null)
  const revealRef = useRef<HTMLButtonElement | null>(null)
  const currentCardId = currentCard?.front.id
  useSecondTap(`${currentCardId} ${isFlipped} ${isEditing}`)
  useEffect(() => {
    if (currentCardId && !isEditing) {
      ;(isFlipped ? answerRef : revealRef).current?.focus({ preventScroll: true })
    }
  }, [currentCardId, isEditing, isFlipped])

  if (!isRoundOpen && dueCount === null && errorMessage) {
    return (
      <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
        <h1 className="title mb-5">Cards</h1>
        <LoadError message={errorMessage} onRetry={() => void session.reload()} />
      </section>
    )
  }

  const undoButton = session.canUndo ? (
    <Button disabled={isBusy || isEditing} onClick={() => void session.undoMarkKnownWord()} variant="plain">
      Undo
    </Button>
  ) : null

  const message =
    failure && failure.place !== 'form' ? (
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <ErrorMessage help={failure.help}>{failure.text}</ErrorMessage>
        {failure.place === 'undo' ? undoButton : null}
      </div>
    ) : session.message ? (
      <div className="flex min-h-11 items-center justify-between gap-x-3" role="status">
        <p className="text-(--soft)">
          <KoreanText>{session.message}</KoreanText>
        </p>
        {undoButton}
      </div>
    ) : null

  if (!isRoundOpen) {
    return (
      <ReviewEnd
        cardsDone={cardsDone}
        isStartingRound={session.isStartingRound}
        message={message}
        moreCards={Math.min(session.roundSize, dueCount ?? 0)}
        onAddLesson={onAddLesson}
        onMakeLesson={onMakeLesson}
        onMore={() => void session.startNextRound()}
        onRead={onRead}
        onStop={onStop}
        roundFailure={session.roundFailure}
      />
    )
  }

  const editButton =
    currentCard && isFlipped ? (
      <Button className="font-medium tablet:text-(--soft)" disabled={isBusy || isEditing} onClick={startEditing} variant="plain">
        Edit card
      </Button>
    ) : null
  const knownWordButton = currentCard ? (
    <Button
      className="font-medium tablet:text-(--soft)"
      disabled={(isBusy && !session.isUpdatingKnownWord) || isEditing}
      onClick={() => void session.markCurrentCardKnown()}
      variant="plain"
      working={session.isUpdatingKnownWord && 'Saving...'}
    >
      I know this word
    </Button>
  ) : null

  return (
    <section aria-label="Cards" className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">Cards</h1>
      <ReviewHeader
        actions={
          <>
            {editButton}
            {knownWordButton}
          </>
        }
        cardsDone={cardsDone}
        cardsInRound={cardsInRound}
        isEditing={isEditing}
        onCancelEdit={closeForm}
        onStop={() => leaveForm(onStop)}
      />

      {currentCard ? (
        <>
          <article className="sheet mt-1 flex flex-1 flex-col tall:min-h-0">
            <div
              className="flex flex-1 flex-col tall:min-h-0 tall:overflow-y-auto tall:[scrollbar-gutter:stable]"
              // Another card, or its answer, starts at its top.
              key={`${currentCardId}-${isFlipped}`}
            >
              {isFlipped ? (
                <ReviewCardBack
                  answerRef={answerRef}
                  card={currentCard}
                  form={
                    isEditing ? (
                      <ReviewCardForm
                        card={currentCard}
                        failure={
                          failure?.place === 'form' ? (
                            <ErrorMessage help={failure.help}>{failure.text}</ErrorMessage>
                          ) : null
                        }
                        isSaving={session.isSavingDetails}
                        onCancel={closeForm}
                        onSave={session.saveCardDetails}
                      />
                    ) : null
                  }
                  isBusy={isBusy}
                  isOtherLanguage={session.isOtherLanguage}
                  onEdit={startEditing}
                  sound={sound}
                />
              ) : (
                <ReviewCardFront card={currentCard} sound={sound} />
              )}
            </div>
            {message ? (
              <div className="shrink-0 border-t border-(--gridlo) px-4 py-1.5 tablet:px-11 tablet:py-2.5 desktop:px-16">
                {message}
              </div>
            ) : null}
            {isEditing ? null : (
              <div className="flex shrink-0 justify-between border-t border-(--gridlo) px-2 py-1 tablet:hidden">
                {editButton}
                <span className="ml-auto">{knownWordButton}</span>
              </div>
            )}
          </article>

          <div
            className={cn('mt-3 h-[104px] shrink-0 tablet:mt-[22px] tablet:h-[122px]', isEditing && 'max-desktop:hidden')}
          >
            {isFlipped ? (
              <ReviewRatingGrid disabled={!canRate} onRate={(rating) => void session.submitRating(rating)} />
            ) : (
              <Button
                className="h-full w-full gap-4 tablet:text-[21px]"
                onClick={session.revealAnswer}
                ref={revealRef}
                variant="primary"
              >
                Show the meaning
                <KeyHint>space</KeyHint>
              </Button>
            )}
          </div>
          {/* Its own player for each card, so the sound stops with the card. */}
          <audio key={currentCardId} ref={audioRef} preload="none" />
        </>
      ) : (
        <Loading className="sheet mt-1 flex-1" />
      )}

      <Question
        noLabel="Keep editing"
        onNo={() => setDiscard(null)}
        onYes={() => discard?.()}
        // While it asks, the card can be saved.
        open={discard !== null && isEditing}
        title="Leave without saving?"
        yesLabel="Discard changes"
      >
        Your new text will be lost.
      </Question>
    </section>
  )
}
