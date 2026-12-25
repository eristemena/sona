"use client";

import type { RefObject } from "react";

import type { ReviewQueueCard } from "@sona/domain/content";

import { Button } from "../ui/button";
import { ReviewCardBack } from "./review-card-back";
import { ReviewCardForm } from "./review-card-form";

interface ReviewCardProps {
  answerRef: RefObject<HTMLDivElement | null>;
  card: ReviewQueueCard;
  /** Why the form was not saved. */
  failureMessage: string | null;
  isBusy: boolean;
  isEditing: boolean;
  isFlipped: boolean;
  isMarkingKnown: boolean;
  isSavingDetails: boolean;
  canReplaySentenceAudio: boolean;
  revealRef: RefObject<HTMLButtonElement | null>;
  showSentenceAudioControl: boolean;
  onCancelEdit: () => void;
  onEdit: () => void;
  onFlip: () => void;
  onMarkKnown: () => Promise<void>;
  onReplaySentenceAudio: () => Promise<void>;
  onSaveDetails: (input: {
    meaning: string | null;
    grammarPattern: string | null;
    grammarDetails: string | null;
  }) => Promise<void>;
}

export function ReviewCard({
  answerRef,
  card,
  failureMessage,
  isBusy,
  isEditing,
  isFlipped,
  isMarkingKnown,
  isSavingDetails,
  canReplaySentenceAudio,
  revealRef,
  showSentenceAudioControl,
  onCancelEdit,
  onEdit,
  onFlip,
  onMarkKnown,
  onReplaySentenceAudio,
  onSaveDetails,
}: ReviewCardProps) {
  const isSentenceCard = /\s/.test(card.front.surface.trim());

  return (
    <article className="rounded-[1.75rem] border border-(--border) bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bg-elevated)_92%,transparent),color-mix(in_srgb,var(--bg-surface)_92%,transparent))] p-6 shadow-(--shadow-soft)">
      <div
        className={
          isFlipped ? "space-y-6" : "flex min-h-74 flex-col justify-between"
        }
      >
        <div
          className={
            isFlipped
              ? undefined
              : "flex flex-1 items-center justify-center text-center"
          }
        >
          <h2
            className={
              isSentenceCard
                ? "text-[20px] font-normal leading-[1.8] tracking-[0.02em] text-(--text-primary)"
                : "text-[32px] font-medium leading-[1.4] text-(--text-primary)"
            }
          >
            {card.front.surface}
          </h2>
        </div>

        {isEditing ? (
          <ReviewCardForm
            card={card}
            failureMessage={failureMessage}
            isSaving={isSavingDetails}
            onCancel={onCancelEdit}
            onSave={onSaveDetails}
          />
        ) : isFlipped ? (
          <ReviewCardBack
            answerRef={answerRef}
            card={card}
            isBusy={isBusy}
            isMarkingKnown={isMarkingKnown}
            canReplaySentenceAudio={canReplaySentenceAudio}
            showSentenceAudioControl={showSentenceAudioControl}
            onEdit={onEdit}
            onMarkKnown={onMarkKnown}
            onReplaySentenceAudio={onReplaySentenceAudio}
          />
        ) : null}

        <div className={isFlipped ? "flex justify-end" : "flex justify-center"}>
          <Button
            onClick={onFlip}
            ref={revealRef}
            type="button"
            variant={isFlipped ? "secondary" : "primary"}
          >
            {isFlipped ? "Answer revealed" : "Reveal answer"}
          </Button>
        </div>
      </div>
    </article>
  );
}