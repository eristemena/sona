import { X } from 'lucide-react'
import { useLayoutEffect } from 'react'

import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import type { LineMeaningNote } from '../../lib/use-line-meaning'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { asksForReload, ErrorMessage } from '../ui/error-message'
import { MeaningText } from '../ui/meaning-text'
import { GreyLines, getPenSize } from './note-parts'

/** The translation of the current line, in the place of the word note. */
export function MeaningNote({
  help = 'The lesson and the voice still work.',
  isBreakdownNext = false,
  language,
  note,
  onRemove,
  onRetry,
  voiceText,
}: {
  help?: string
  /** After the meaning, Claude breaks down this line. */
  isBreakdownNext?: boolean
  language: MeaningLanguage
  note: LineMeaningNote
  /** Just before it goes away, while the focus can still be in it. */
  onRemove: () => void
  onRetry: () => void
  /** What the voice does at the end of this line, or null. */
  voiceText: string | null
}) {
  useLayoutEffect(() => onRemove, [onRemove])

  switch (note.kind) {
    case 'text':
      return (
        <>
          <p className={cn('pen fade-in mt-1 desktop:mt-3', getPenSize(note.text))}>
            <MeaningText language={language}>{note.text}</MeaningText>
          </p>
          {/* It is seen beside the button of the breakdown. Here it is read aloud when it changes. */}
          {voiceText ? <p className="sr-only">{voiceText}</p> : null}
        </>
      )
    case 'writing':
      return (
        <div className="mt-2 desktop:mt-3">
          <GreyLines />
          <p className="mt-3">Claude writes the meaning of each line.</p>
          <p className="text-(--soft)">
            {isBreakdownNext ? 'After that, it breaks down this line.' : 'This takes some seconds, only the first time.'}
          </p>
        </div>
      )
    case 'failed':
      return (
        <div className="mt-1 desktop:mt-3">
          <ErrorMessage help={help}>{note.message}</ErrorMessage>
          {note.isChanged || asksForReload(note.message) ? null : (
            <Button className="mt-4 min-h-12" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      )
    case 'no-korean':
      return <p className="mt-1 text-(--soft) desktop:mt-3">This line has no Korean.</p>
    case 'soon':
      return null
  }
}

export function MeaningNoteTitle({ onClose, onRemove }: { onClose: () => void; onRemove: () => void }) {
  useLayoutEffect(() => onRemove, [onRemove])

  return (
    // On a sheet it stays at the top when the note scrolls. The sheet has 16 px of padding, and sticky counts from there.
    <div className="flex items-center justify-between gap-3 max-desktop:sticky max-desktop:-top-4 max-desktop:z-10 max-desktop:-mx-5 max-desktop:-mt-4 max-desktop:bg-(--paper) max-desktop:px-5 max-desktop:pt-4 tablet:max-desktop:-mx-8 tablet:max-desktop:px-8">
      <h2 className="font-semibold">Meaning</h2>
      <button
        aria-label="Close the meaning"
        className="-mr-3 grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-(--gridlo)"
        onClick={onClose}
        type="button"
      >
        <X aria-hidden="true" className="size-[22px]" />
      </button>
    </div>
  )
}
