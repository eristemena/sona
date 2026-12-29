'use client'

import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'

import type { CheckedLine, ExerciseRound as Round, MissingParticle } from '@sona/domain/content/exercise'

import { placedPieces } from '../../lib/exercise-pieces'
import { useExerciseFocus, useExerciseKeys } from '../../lib/use-exercise-keys'
import { useExerciseRound, type ExerciseSteps } from '../../lib/use-exercise-round'
import { useIsPhone } from '../../lib/use-is-phone'
import { cn } from '../../lib/utils'
import { SERVER_UNREACHABLE_MESSAGE } from '../../lib/web-api'
import { LineVoice } from '../listen/line-voice'
import { ReviewHeader } from '../review/review-header'
import { Button } from '../ui/button'
import { KeyHint } from '../ui/key-hint'
import { MeaningText } from '../ui/meaning-text'
import { ExercisePaper, PAPER_ROWS } from './exercise-paper'
import { ExerciseMessage, ExerciseSheet, LARGE_BUTTON } from './exercise-sheet'
import { LineAnswer } from './line-answer'
import { PieceButtons } from './piece-buttons'
import { WrittenLine } from './written-line'

interface ExerciseRoundProps {
  audioRef: RefObject<HTMLAudioElement | null>
  round: Round
  onDone: () => void
  onMore: (more: number | null) => void
  onRead: (contentItemId: string) => void
  onStop: () => void
}

export function ExerciseRound({ audioRef, onDone, onMore, onRead, onStop, round }: ExerciseRoundProps) {
  const now = useExerciseRound({ audioRef, onDone, onMore, round })
  const { canCheck, form, index, isLast, isOver, isSlow, line, meaning, pieces, placedAt, step, voice } = now
  const sectionRef = useRef<HTMLElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  useExerciseKeys(now)
  useExerciseFocus(sectionRef, now)

  // Another line, and the answer, start at their top.
  useLayoutEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [index, isOver])

  const shown = useMemo(() => {
    const { basicForm, forms, particles, words } = line
    // The last word has a sign at its end after "Check".
    return [...words, ...particles, basicForm, ...forms.flatMap((one) => one.split(' ').map((word) => `${word}.`))]
  }, [line])
  const placed = placedAt === null ? null : placedPieces(pieces)[placedAt]

  return (
    <ExerciseSheet
      bar={
        <>
          {step.kind === 'line' ? (
            <LineVoice isFirstListen={voice.entry === 'tap'} onSpeedChange={voice.changeSpeed} voice={voice} />
          ) : null}
          <Button
            aria-disabled={!isOver && !canCheck ? true : undefined}
            className={cn(LARGE_BUTTON, !isOver && !canCheck && 'opacity-45')}
            data-part="main"
            onClick={now.pressMain}
            variant="primary"
            working={isSlow && 'Loading...'}
          >
            {!isOver ? 'Check' : isLast ? 'Finish' : 'Next line'}
            <KeyHint>enter</KeyHint>
          </Button>
        </>
      }
      foot={
        now.canBuildAgain ? (
          <Button className="tablet:text-[17px]" onClick={now.buildAgain} variant="plain">
            Build this line again
            <KeyHint>R</KeyHint>
          </Button>
        ) : null
      }
      header={
        <ReviewHeader
          cardsDone={index}
          cardsInRound={round.lines.length}
          isLoading={voice.isSlow}
          onStop={onStop}
          unit="line"
        />
      }
      ref={sectionRef}
      scrollRef={scrollRef}
      shown={shown}
      strip={
        isOver ? null : (
          <div className="flex min-h-[54px] shrink-0 items-center justify-between border-t border-(--gridlo) px-2 tablet:min-h-[62px] tablet:justify-end tablet:gap-5 tablet:px-7 desktop:px-14">
            <Button className="tablet:text-[17px]" onClick={now.showNextPiece} variant="plain">
              Next piece
            </Button>
            <Button className="tablet:text-[17px]" onClick={now.showLine} variant="plain">
              Show the line
            </Button>
          </div>
        )
      }
    >
      {(paper, width) => (
        <>
          <p className={cn('pen shrink-0 text-balance leading-[1.05] tablet:leading-[1.1]', penSize(meaning))}>
            <MeaningText language={round.language}>{meaning}</MeaningText>
          </p>
          <Message now={now} />
          {step.kind === 'line' ? (
            <LineAnswer
              answer={step.answer}
              // Another line has nothing of this one.
              key={line.id}
              language={round.language}
              meaning={meaning}
              onMeaning={now.setNewMeaning}
              onRead={onRead}
              onRemove={() => sectionRef.current?.querySelector<HTMLElement>('[data-part=main]')?.focus({ preventScroll: true })}
              paper={paper}
              scrollRef={scrollRef}
              spoken={voice.spokenWord}
            />
          ) : step.kind === 'changed' ? (
            <WrittenLine className={PAPER_ROWS} line={builtLine(now)} name="yours" paper={paper} />
          ) : (
            <>
              <ExercisePaper
                basicForm={line.basicForm}
                form={form}
                onMoveTo={now.moveTo}
                onTakeBack={now.takeBack}
                onTakeBackForm={() => now.choose(null)}
                paper={paper}
                pieces={pieces}
              />
              <PieceButtons form={form} line={line} onChoose={now.choose} onPlace={now.place} pieces={pieces} width={width} />
            </>
          )}
          {/* The focus goes on to the next piece, so this says where the last one went. */}
          <p className="sr-only" role="status">
            {placed && !isOver ? (
              <>
                <span lang="ko">{placed.text}</span>, place {placedAt! + 1}
              </>
            ) : null}
          </p>
        </>
      )}
    </ExerciseSheet>
  )
}

/** Nothing in it says "right" before "Check", and never "wrong". */
function Message({ now: { failure, step, voice } }: { now: ExerciseSteps }) {
  const isPhone = useIsPhone()
  const problem = step.kind === 'changed' ? 'This line was changed.' : step.kind === 'line' ? voice.failure : failure
  if (problem) {
    // The long text would touch the paper of a phone.
    return <ExerciseMessage isError text={isPhone && problem === SERVER_UNREACHABLE_MESSAGE ? 'Sona cannot reach the server.' : problem} />
  }
  if (step.kind !== 'line') {
    return <ExerciseMessage isHiddenWhenLow text="Build this line in Korean." />
  }
  return <ExerciseMessage {...describe(step.answer)} />
}

function describe({ mayBeRight, missing, result }: CheckedLine): { text: string; more?: string[]; news?: ReactNode } {
  const differ = 'The underlined parts differ.'
  switch (result) {
    case 'shown':
      return { text: 'This is the line.' }
    case 'same':
      return { text: 'Same as in your lesson.' }
    case 'right-too':
      return { text: 'This is right too.', more: [differ] }
    case 'other':
      return {
        text: 'Your lesson says it this way.',
        more: mayBeRight ? [differ, 'Your line may be right too. Sona cannot tell.'] : [differ],
        news: missing && sayMissing(missing),
      }
  }
}

function sayMissing({ kind, text }: MissingParticle): ReactNode {
  const particle = (
    <span className="font-ko font-bold" lang="ko">
      {text}
    </span>
  )
  switch (kind) {
    case 'changes':
      return <>Without {particle} the meaning changes.</>
    case 'needed':
      return <>This line needs {particle}.</>
    case 'unclear':
      return <>Without {particle} the meaning may change. Sona cannot tell.</>
  }
}

/** The line of the learner as it stands there. The lesson has no such line any more, so it has no sign at its end. */
function builtLine({ form, line, pieces }: ExerciseSteps) {
  const words = placedPieces(pieces)
    .map(({ kind, text }, index) => (kind === 'word' && index > 0 ? ` ${text}` : text))
    .join('')
  const before = words && `${words} `
  return { text: `${before}${form ?? line.basicForm}`, marks: [], formAt: before.length }
}

/** The longer the meaning, the smaller. */
const penSize = (text: string) =>
  text.length <= 20
    ? 'text-[34px] max-[389px]:text-[30px] tablet:text-[44px] desktop:text-[56px]'
    : text.length <= 45
      ? 'text-[30px] max-[389px]:text-[28px] tablet:text-[36px] desktop:text-[42px]'
      : 'text-[28px] max-[389px]:text-[26px] tablet:text-[30px] desktop:text-[32px]'
