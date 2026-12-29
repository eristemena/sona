'use client'

import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'

import type { BuildLine, BuildRound } from '@sona/domain/content/build-line'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import { lessonAddress } from '../../lib/address'
import { useBuildFocus, useBuildKeys } from '../../lib/use-build-keys'
import { useBuildRound, type Round } from '../../lib/use-build-round'
import { useFreeWidth } from '../../lib/use-free-width'
import { useIsLowPhone, useIsPhone } from '../../lib/use-is-phone'
import { useLineMeaning } from '../../lib/use-line-meaning'
import { cn } from '../../lib/utils'
import { MeaningNote } from '../reading/meaning-note'
import { ReviewHeader } from '../review/review-header'
import { Button } from '../ui/button'
import { KeyHint } from '../ui/key-hint'
import { KoreanText } from '../ui/korean-text'
import { MeaningText } from '../ui/meaning-text'
import { fitPaper, paperWidth } from '../ui/paper-parts'
import { LinePaper } from './line-paper'
import { LineVoice, PlayCircle } from './line-voice'
import { LineWords } from './line-words'

interface LineRoundProps {
  audioRef: RefObject<HTMLAudioElement | null>
  round: BuildRound
  onDone: () => void
  onRead: (contentItemId: string) => void
  onStop: () => void
}

export function LineRound({ audioRef, onDone, onRead, onStop, round }: LineRoundProps) {
  const now = useBuildRound({ audioRef, onDone, round })
  const { index, isLast, line, main, placed, step, voice, words } = now
  const isPhone = useIsPhone()
  const isLow = useIsLowPhone()
  const [widthRef, width] = useFreeWidth<HTMLDivElement>()
  const sectionRef = useRef<HTMLElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const lines = useMemo(
    () => round.lines.map(({ blockId, korean, translation }) => ({ id: blockId, korean, ...(translation ? { translation } : {}) })),
    [round],
  )
  const meaning = useLineMeaning(lines, line?.blockId ?? null, round.language, 'This line was changed.')
  useBuildKeys(now)
  useBuildFocus(sectionRef, now)

  // Another line starts at its top.
  useLayoutEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [index])

  const paper = fitPaper(width, words?.tray ?? [], { isLow, isPhone })
  const placedAt = words && placed !== null ? words.places.indexOf(placed) : -1

  return (
    <section aria-label="Listen and build" className="flex min-h-0 flex-1 flex-col" ref={sectionRef}>
      <h1 className="sr-only">Listen and build</h1>
      <ReviewHeader
        cardsDone={index}
        cardsInRound={round.lines.length}
        isLoading={voice.isSlow && main !== 'play'}
        onStop={onStop}
        unit="line"
      />

      <article className="sheet mt-1 flex flex-1 flex-col tall:min-h-0">
        <div
          className="flex flex-1 flex-col px-4 pt-2 tablet:px-9 tablet:pt-[26px] tall:min-h-0 tall:overflow-y-auto tall:[scrollbar-gutter:stable] desktop:px-16 desktop:pt-11 desktop:[@media(max-height:819px)]:pt-4"
          ref={scrollRef}
        >
          <div className="flex w-full flex-1 flex-col" ref={widthRef}>
            <div
              className="mx-auto flex max-w-full flex-1 flex-col"
              style={{ width: width > 0 ? paperWidth(paper) : undefined }}
            >
              <Message isPhone={isPhone} round={now} />
              <LinePaper
                className="mt-2 gap-y-2 low:mt-1 low:gap-y-1 tablet:mt-3 tablet:gap-y-3 desktop:gap-y-3.5"
                line={line}
                onTakeBack={now.takeBack}
                paper={paper}
                spoken={line && voice.spokenWord}
                words={words}
              />
              {words ? (
                <LineWords
                  className="pb-5 pt-[22px] max-tablet:mt-auto low:pb-2.5 low:pt-3 tablet:pt-11 desktop:pt-[54px] desktop:[@media(max-height:819px)]:pt-7"
                  onPlace={now.place}
                  words={words}
                />
              ) : null}
              {line ? <AfterLine language={round.language} line={line} meaning={meaning} onRead={onRead} /> : null}
            </div>
          </div>
        </div>
        {step === 'build' ? (
          <div className="flex min-h-[54px] shrink-0 items-center justify-between border-t border-(--gridlo) px-2 tablet:min-h-[62px] tablet:justify-end tablet:gap-5 tablet:px-7 desktop:px-14">
            <Button className="tablet:text-[17px]" onClick={now.showNextWord} variant="plain">
              Next word
            </Button>
            <Button className="tablet:text-[17px]" onClick={now.showLine} variant="plain">
              Show the line
            </Button>
          </div>
        ) : null}
        {/* The focus goes on to the next word, so this says where the last one went. */}
        <p className="sr-only" role="status">
          {placedAt === -1 ? null : (
            <>
              <span lang="ko">{words!.tray[placed!]}</span>, place {placedAt + 1} of {words!.places.length}
            </>
          )}
        </p>
      </article>

      <div className="mt-3 flex h-[104px] shrink-0 gap-2 low:h-[72px] tablet:mt-[22px] tablet:h-[122px] tablet:gap-4">
        {main === 'play' ? null : (
          <LineVoice isFirstListen={step === 'listen'} onSpeedChange={voice.changeSpeed} voice={voice} />
        )}
        <Button
          aria-disabled={main === 'check' && (!words || words.places.includes(null)) ? true : undefined}
          className="h-full min-w-0 flex-1 gap-4 px-3 text-[19px] aria-disabled:cursor-default aria-disabled:opacity-45 tablet:text-[21px] desktop:gap-[18px] desktop:text-[24px]"
          data-part="main"
          onClick={now.pressMain}
          variant="primary"
        >
          {main === 'play' ? (
            <>
              <PlayCircle className="size-[50px] low:size-11 tablet:size-[58px]" isOn={voice.isOn} />
              {voice.isSlow ? 'Loading...' : 'Play the line'}
            </>
          ) : main === 'check' ? (
            'Check'
          ) : isLast ? (
            'Finish'
          ) : (
            'Next line'
          )}
          <KeyHint>enter</KeyHint>
        </Button>
      </div>
    </section>
  )
}

/** The text above the paper. Nothing in it says "right" or "wrong". */
function Message({ isPhone, round }: { isPhone: boolean; round: Round }) {
  const { isLast, isNotYet, main, step, voice, words } = round
  const goOn = isLast ? 'finish' : 'go on with the next line'
  const kept = words?.kept ?? 0

  let text = 'Put the words in the order of the voice.'
  let more: string | null = null
  if (step === 'line') {
    text = 'This is the line.'
  } else if (step === 'listen') {
    text = `${main === 'play' ? 'First you only listen.' : 'Listen.'} The words come after the voice.`
  } else if (isNotYet) {
    text = 'Not the order of the voice yet.'
    more = [
      kept === 0 ? null : kept === 1 ? 'The first word stays.' : `The first ${kept} words stay.`,
      isPhone ? 'Hear it again.' : 'Hear it again, then go on.',
    ]
      .filter(Boolean)
      .join(' ')
  }
  if (voice.failure) {
    text = voice.failure
    more = step === 'listen' ? (isPhone ? `Press Play, or ${goOn}.` : `Press Play to try again, or ${goOn}.`) : null
  }

  const content = (
    <>
      <span className={cn(more && 'font-semibold', voice.failure && 'font-medium text-(--red)')} role={voice.failure ? 'alert' : undefined}>
        {text}
      </span>
      {more ? <span className="text-(--soft) max-tablet:text-[15px]">{more}</span> : null}
    </>
  )
  // Not while the voice speaks, and an error is read out by itself.
  const isRead = !voice.failure && (step !== 'listen' || main === 'play')
  const box = 'flex flex-1 flex-col justify-center tablet:flex-row tablet:flex-wrap tablet:items-center tablet:justify-start tablet:gap-x-3'

  return (
    <div
      className="flex min-h-[52px] shrink-0 leading-[1.4] low:min-h-11 low:leading-[1.3] tablet:min-h-14 tablet:text-[19px]"
      data-part="message"
    >
      <div className={isRead ? box : 'contents'} role="status">
        {isRead ? content : null}
      </div>
      {isRead ? null : <div className={box}>{content}</div>}
    </div>
  )
}

/** What the line means, and the lesson where it comes from. */
function AfterLine({
  language,
  line: { blockId, contentItemId, lessonTitle },
  meaning,
  onRead,
}: {
  language: MeaningLanguage
  line: BuildLine
  meaning: ReturnType<typeof useLineMeaning>
  onRead: (contentItemId: string) => void
}) {
  const text = meaning.textOf(blockId)

  return (
    <div className="pb-5 pt-[26px] tablet:pt-11 desktop:pt-[54px] desktop:[@media(max-height:819px)]:pt-7">
      <div className="mb-4 min-h-12 tablet:mb-5">
        {text ? (
          <p className={cn('pen fade-in', penSize(text))}>
            <MeaningText language={language}>{text}</MeaningText>
          </p>
        ) : meaning.note ? (
          <MeaningNote
            help="The line and the voice still work."
            language={language}
            note={meaning.note}
            onRemove={() => undefined}
            onRetry={meaning.open}
            voiceText={null}
          />
        ) : (
          <Button className="min-h-12 px-6" onClick={meaning.open}>
            Meaning
          </Button>
        )}
      </div>
      <p className="text-(--soft) tablet:text-[17px]">
        from{' '}
        <a
          className="-my-2.5 inline-block py-2.5 font-medium text-(--ink) underline decoration-1 underline-offset-4"
          href={lessonAddress(contentItemId)}
          onClick={(event) => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
              event.preventDefault()
              onRead(contentItemId)
            }
          }}
        >
          <KoreanText>{lessonTitle}</KoreanText>
        </a>
      </p>
    </div>
  )
}

/** The sheet has more room than the note in a lesson. */
const penSize = (text: string) =>
  text.length <= 20
    ? 'text-[42px] desktop:text-[62px]'
    : text.length <= 45
      ? 'text-[32px] desktop:text-[46px]'
      : 'text-[25px] desktop:text-[36px]'
