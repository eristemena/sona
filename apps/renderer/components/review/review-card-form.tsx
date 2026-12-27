'use client'

import { useState, type ReactNode } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content'
import { LANGUAGE_NAMES } from '@sona/domain/content/meaning-language'

import { useUnsavedText } from '../../lib/unsaved-text'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'
import { GrowingTextarea } from '../ui/growing-textarea'
import { langOf } from '../ui/meaning-text'

interface ReviewCardFormProps {
  card: ReviewQueueCard
  /** Why it was not saved. */
  failure: ReactNode
  isSaving: boolean
  onCancel: () => void
  onSave: (input: {
    meaning: string | null
    grammarPattern: string | null
    grammarDetails: string | null
  }) => Promise<void>
}

export function ReviewCardForm({ card, failure, isSaving, onCancel, onSave }: ReviewCardFormProps) {
  const [meaning, setMeaning] = useState(card.back.meaning ?? '')
  const [grammarPattern, setGrammarPattern] = useState(card.back.grammarPattern ?? '')
  const [grammarDetails, setGrammarDetails] = useState(card.back.grammarDetails ?? '')
  const isLoginEnded = useUnsavedText(
    meaning !== (card.back.meaning ?? '') ||
      grammarPattern !== (card.back.grammarPattern ?? '') ||
      grammarDetails !== (card.back.grammarDetails ?? ''),
  )

  return (
    <div className="space-y-6">
      <p className="font-ko text-[34px] font-bold leading-tight tablet:hidden" lang="ko">
        {card.front.surface}
      </p>
      <Field label="Meaning">
        <GrowingTextarea
          autoFocus
          className={cn(fieldClassName, 'min-h-14')}
          lang={langOf(card.back.language)}
          onChange={(event) => setMeaning(event.target.value)}
          value={meaning}
        />
      </Field>
      <Field label="Pattern">
        <input
          className={fieldClassName}
          lang={langOf(card.back.language)}
          onChange={(event) => setGrammarPattern(event.target.value)}
          value={grammarPattern}
        />
      </Field>
      <Field label="Explanation">
        <GrowingTextarea
          className={cn(fieldClassName, 'min-h-28')}
          lang={langOf(card.back.language)}
          onChange={(event) => setGrammarDetails(event.target.value)}
          value={grammarDetails}
        />
      </Field>

      {isLoginEnded ? <LoginEndedMessage /> : failure}

      <p className="mb-4 text-(--soft)">Only the {LANGUAGE_NAMES[card.back.language]} text changes.</p>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() =>
            void onSave({
              meaning: normalizeField(meaning),
              grammarPattern: normalizeField(grammarPattern),
              grammarDetails: normalizeField(grammarDetails),
            })
          }
          variant="primary"
          working={isSaving && 'Saving...'}
        >
          Save card
        </Button>
        <Button className="min-h-[54px] px-[26px]" disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function normalizeField(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}
