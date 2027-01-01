import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'
import { KoreanText } from '../ui/korean-text'

interface LastActionLineProps {
  /** What failed. It stands in the place of the text. */
  failure: { id: number; text: string; help: string | null } | null
  isDisabled: boolean
  /** At the end of a round on a phone. It has no strip of its own around it there. */
  isUnderStudyDay: boolean
  /** An action is on its way. The button keeps its colour, and a tap does nothing. */
  isWorking: boolean
  /** Without it there is nothing to take back. */
  onUndo: (() => void) | null
  text: string | null
}

/** What happened to the last card, with Undo. */
export function LastActionLine({ failure, isDisabled, isUnderStudyDay, isWorking, onUndo, text }: LastActionLineProps) {
  return (
    <div
      className="flex min-h-11 items-center gap-x-3 max-tablet:justify-between tablet:gap-x-1.5"
      role={failure ? undefined : 'status'}
    >
      <div className={cn(isUnderStudyDay && 'py-1.5')}>
        {failure ? (
          // A new one each time, so that a screen reader also says the same text again.
          <ErrorMessage className="[&_p]:mt-0" help={failure.help} key={failure.id}>
            {failure.text}
          </ErrorMessage>
        ) : (
          <p className="text-(--soft)">
            <KoreanText>{text ?? ''}</KoreanText>
          </p>
        )}
      </div>
      {onUndo ? (
        // On a phone its last letter stands at the edge of the text.
        <Button className="max-tablet:-mr-2" disabled={isDisabled} onClick={onUndo} variant="plain" working={isWorking && 'Undo'}>
          Undo
        </Button>
      ) : null}
    </div>
  )
}
