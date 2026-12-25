'use client'

import type { ComponentProps, ReactNode, RefObject } from 'react'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { KeyHint } from '../ui/key-hint'
import { ReviewCardBack } from './review-card-back'
import { ReviewCardForm } from './review-card-form'

interface ReviewCardProps extends ComponentProps<typeof ReviewCardBack> {
  /** Why the form was not saved. */
  formFailure: ReactNode
  isEditing: boolean
  isFlipped: boolean
  isSavingDetails: boolean
  /** What happened to the card before, or what failed now. */
  message: ReactNode
  onCancelEdit: () => void
  onFlip: () => void
  onSaveDetails: ComponentProps<typeof ReviewCardForm>['onSave']
  revealRef: RefObject<HTMLButtonElement | null>
}

export function ReviewCard({
  formFailure,
  isEditing,
  isFlipped,
  isSavingDetails,
  message,
  onCancelEdit,
  onFlip,
  onSaveDetails,
  revealRef,
  ...back
}: ReviewCardProps) {
  const { card } = back
  const isSentenceCard = /\s/.test(card.front.surface.trim())

  return (
    <article className="sheet flex min-h-[380px] flex-col">
      <div className="flex flex-1 flex-col px-5 py-7 tablet:px-11 tablet:py-9">
        <h2
          className={cn(
            'font-ko',
            isSentenceCard
              ? 'text-[24px] leading-[1.6] tablet:text-[34px]'
              : 'text-[52px] font-bold leading-tight tablet:text-[80px]',
          )}
          lang="ko"
        >
          {card.front.surface}
        </h2>

        {isEditing ? (
          <ReviewCardForm
            card={card}
            failure={formFailure}
            isSaving={isSavingDetails}
            onCancel={onCancelEdit}
            onSave={onSaveDetails}
          />
        ) : isFlipped ? (
          <ReviewCardBack {...back} />
        ) : (
          <div className="mt-auto pt-8">
            <Button onClick={onFlip} ref={revealRef} variant="primary">
              Show the meaning
              <KeyHint>space</KeyHint>
            </Button>
          </div>
        )}
      </div>

      {message ? (
        <div className="border-t border-(--gridlo) px-5 py-3 tablet:px-11">{message}</div>
      ) : null}
    </article>
  )
}
