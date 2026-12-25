'use client'

import { useState } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content'

import { useUnsavedText } from '../../lib/unsaved-text'
import { Button } from '../ui/button'
import { ErrorMessage, LoginEndedMessage } from '../ui/error-message'

interface ReviewCardFormProps {
  card: ReviewQueueCard;
  failureMessage: string | null;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (input: {
    meaning: string | null;
    grammarPattern: string | null;
    grammarDetails: string | null;
  }) => Promise<void>;
}

export function ReviewCardForm({
  card,
  failureMessage,
  isSaving,
  onCancel,
  onSave,
}: ReviewCardFormProps) {
  const [meaning, setMeaning] = useState(card.back.meaning ?? "");
  const [grammarPattern, setGrammarPattern] = useState(
    card.back.grammarPattern ?? "",
  );
  const [grammarDetails, setGrammarDetails] = useState(
    card.back.grammarDetails ?? "",
  );
  const isLoginEnded = useUnsavedText(
    meaning !== (card.back.meaning ?? "") ||
      grammarPattern !== (card.back.grammarPattern ?? "") ||
      grammarDetails !== (card.back.grammarDetails ?? ""),
  );

  async function handleSave() {
    await onSave({
      meaning: normalizeField(meaning),
      grammarPattern: normalizeField(grammarPattern),
      grammarDetails: normalizeField(grammarDetails),
    });
  }

  return (
    <div className="space-y-4 rounded-[1.25rem] border border-(--border) bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] p-4 panel-enter">
      <div className="space-y-2">
        <label
          className="block text-xs font-medium uppercase tracking-[0.22em] text-(--text-muted)"
          htmlFor="review-card-meaning"
        >
          Meaning
        </label>
        <textarea
          className="min-h-24 w-full rounded-xl border border-(--border) bg-(--bg-surface) px-3 py-2 text-sm text-(--text-primary) outline-none focus:border-(--accent)"
          id="review-card-meaning"
          onChange={(event) => setMeaning(event.target.value)}
          value={meaning}
        />
      </div>

      <div className="space-y-2">
        <label
          className="block text-xs font-medium uppercase tracking-[0.22em] text-(--text-muted)"
          htmlFor="review-card-grammar-pattern"
        >
          Grammar pattern
        </label>
        <input
          className="w-full rounded-xl border border-(--border) bg-(--bg-surface) px-3 py-2 text-sm text-(--text-primary) outline-none focus:border-(--accent)"
          id="review-card-grammar-pattern"
          onChange={(event) => setGrammarPattern(event.target.value)}
          value={grammarPattern}
        />
      </div>

      <div className="space-y-2">
        <label
          className="block text-xs font-medium uppercase tracking-[0.22em] text-(--text-muted)"
          htmlFor="review-card-grammar-details"
        >
          Grammar details
        </label>
        <textarea
          className="min-h-24 w-full rounded-xl border border-(--border) bg-(--bg-surface) px-3 py-2 text-sm text-(--text-primary) outline-none focus:border-(--accent)"
          id="review-card-grammar-details"
          onChange={(event) => setGrammarDetails(event.target.value)}
          value={grammarDetails}
        />
      </div>

      {isLoginEnded ? (
        <LoginEndedMessage />
      ) : failureMessage ? (
        <ErrorMessage>{failureMessage}</ErrorMessage>
      ) : null}

      <div className="flex justify-end gap-3">
        <Button
          disabled={isSaving}
          onClick={onCancel}
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
        <Button
          disabled={isSaving}
          onClick={() => void handleSave()}
          type="button"
          variant="primary"
        >
          {isSaving ? "Saving…" : "Save details"}
        </Button>
      </div>
    </div>
  );
}

function normalizeField(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}
