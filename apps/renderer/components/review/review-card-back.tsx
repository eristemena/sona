'use client'

import { Volume2 } from "lucide-react";
import type { RefObject } from "react";

import type { ReviewQueueCard } from '@sona/domain/content'

import { Button } from '../ui/button'

interface ReviewCardBackProps {
  answerRef: RefObject<HTMLDivElement | null>;
  card: ReviewQueueCard;
  isBusy: boolean;
  isMarkingKnown: boolean;
  canReplaySentenceAudio: boolean;
  showSentenceAudioControl: boolean;
  onEdit: () => void;
  onMarkKnown: () => Promise<void>;
  onReplaySentenceAudio: () => Promise<void>;
}

export function ReviewCardBack({
  answerRef,
  card,
  isBusy,
  isMarkingKnown,
  canReplaySentenceAudio,
  showSentenceAudioControl,
  onEdit,
  onMarkKnown,
  onReplaySentenceAudio,
}: ReviewCardBackProps) {
  return (
    <div
      className="space-y-4 rounded-[1.25rem] border border-(--border) bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] p-4 outline-none panel-enter"
      ref={answerRef}
      tabIndex={-1}
    >
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-(--text-muted)">
          Meaning
        </p>
        <p className="mt-2 text-[17px] leading-7 text-(--text-primary)">
          {card.back.meaning ??
            "No saved meaning yet. Add one so this card stays useful offline."}
        </p>
        {card.back.romanization ? (
          <div className="mt-2 flex items-center gap-2">
            <p className="text-sm italic text-(--text-secondary)">
              {card.back.romanization}
            </p>
            {showSentenceAudioControl ? (
              <button
                aria-label="Replay sentence audio"
                className="inline-flex h-4 w-4 items-center justify-center text-(--text-muted) disabled:opacity-50"
                disabled={!canReplaySentenceAudio}
                onClick={() => void onReplaySentenceAudio()}
                type="button"
              >
                <Volume2 aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {card.back.grammarPattern ? (
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-(--text-muted)">
            Pattern
          </p>
          <p className="mt-2 text-sm text-(--text-secondary)">
            {card.back.grammarPattern}
          </p>
        </div>
      ) : null}

      {card.back.grammarDetails ? (
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-(--text-muted)">
            Grammar details
          </p>
          <p className="mt-2 text-sm leading-6 text-(--text-secondary)">
            {card.back.grammarDetails}
          </p>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[color-mix(in_srgb,var(--border)_70%,transparent)] bg-[color-mix(in_srgb,var(--bg-surface)_86%,transparent)] p-4">
        <p className="text-xs uppercase tracking-[0.22em] text-(--text-muted)">
          Captured from reading
        </p>
        <p className="mt-3 text-sm leading-7 text-(--text-primary)">
          {card.back.sentenceContext ?? "Source sentence is unavailable."}
        </p>
        {card.back.sentenceTranslation ? (
          <p className="mt-2 text-sm italic leading-6 text-(--text-secondary)">
            {card.back.sentenceTranslation}
          </p>
        ) : null}
      </div>

      <div className="flex justify-end gap-3">
        <Button
          disabled={isBusy}
          onClick={() => void onMarkKnown()}
          type="button"
          variant="ghost"
        >
          {isMarkingKnown ? "Saving known word…" : "Mark known"}
        </Button>
        <Button
          disabled={isBusy}
          onClick={onEdit}
          type="button"
          variant="secondary"
        >
          Edit details
        </Button>
      </div>
    </div>
  );
}
