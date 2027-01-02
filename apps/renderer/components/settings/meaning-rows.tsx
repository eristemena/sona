'use client'

import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PRICE_OF_KIND } from '@sona/domain/content/card-kinds'
import { PRICE_OF_CARD, type CardTextsSnapshot } from '@sona/domain/content/card-texts'
import { describePrice, NOT_GOOD_ANSWER, type StoppedWork } from '@sona/domain/content/card-work'
import { LANGUAGE_NAMES, otherLanguage, type MeaningLanguage } from '@sona/domain/content/meaning-language'

import { forgetLines } from '../../lib/lesson-lines'
import { useCardKinds, useCardTexts } from '../../lib/use-card-jobs'
import { explainError } from '../../lib/web-api'
import { Button } from '../ui/button'
import { ChoiceButtons } from '../ui/choice-buttons'
import { SentenceSquares } from '../ui/progress-squares'
import { ok, problem, Row } from './row'

/** Each language has its own name, so the learner finds it in any position. */
const LANGUAGE_OPTIONS: Array<{ value: MeaningLanguage; label: string; lang?: string }> = [
  { value: 'en', label: 'English' },
  { value: 'id', label: 'Bahasa Indonesia', lang: 'id' },
]

const cards = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`

/** The choice of the language, and under it the cards that miss it or the kind of their word. */
export function MeaningRows({ saved }: { saved: MeaningLanguage }) {
  const [language, setLanguage] = useState(saved)
  const [failure, setFailure] = useState<string | null>(null)

  async function choose(next: MeaningLanguage) {
    const before = language
    setLanguage(next)
    setFailure(null)
    try {
      await window.sona.settings.setMeaningLanguage(next)
      // They have the translations of the other language.
      forgetLines()
    } catch (error) {
      setLanguage(before)
      setFailure(explainError(error, 'This change was not saved.'))
    }
  }

  return (
    <>
      <Row
        isWide
        text={failure ? problem(failure) : ok('For words, cards and lines')}
        title="Language of the meanings"
      >
        <ChoiceButtons
          className="max-tablet:w-full max-tablet:*:flex-1 max-tablet:*:px-1 max-[359px]:text-[15px]"
          label="Language of the meanings"
          onChange={(next) => void choose(next)}
          options={LANGUAGE_OPTIONS}
          value={language}
        />
      </Row>
      <CardTextsRow language={language} />
      <CardKindsRow />
    </>
  )
}

/** Nothing here starts by itself, because Claude is paid for each card. */
function CardTextsRow({ language }: { language: MeaningLanguage }) {
  const { failure, isReady, isStarting, snapshot, start } = useCardTexts(language)
  if (!snapshot) {
    return null
  }

  const { all, missing, work } = snapshot
  const name = LANGUAGE_NAMES[language]

  if (work.status === 'writing') {
    return <WritingRow name="cards" title={`Claude writes the ${LANGUAGE_NAMES[work.language]}`} work={work} />
  }

  if (missing[language] === 0) {
    return isReady ? (
      <ReadyRow name="cards" title={all === 1 ? `Your card is in ${name}` : `All ${all} cards are in ${name}`}>
        A new card gets its {name} when you add it.
      </ReadyRow>
    ) : null
  }

  return (
    <MissingRow
      button={`Write ${name}`}
      failure={failure}
      isStarting={isStarting}
      name="cards"
      onStart={start}
      price={describePrice(missing[language], PRICE_OF_CARD)}
      stopped={work.status === 'stopped' && work.language === language ? work : null}
      title={describeMissing(snapshot, language)}
      untilThen={`Your cards show ${LANGUAGE_NAMES[otherLanguage(language)]} until then.`}
    />
  )
}

/** The cards from before Sona asked for the kind of a word. */
function CardKindsRow() {
  const { failure, isReady, isStarting, snapshot, start } = useCardKinds()
  if (!snapshot) {
    return null
  }

  const { all, missing, work } = snapshot
  if (work.status === 'writing') {
    return <WritingRow name="kinds" title="Claude writes the kinds of words" work={work} />
  }

  if (missing === 0) {
    return isReady ? (
      <ReadyRow name="kinds" title={all === 1 ? 'Your card is done' : `All ${all} cards are done`}>
        When Claude was not sure, a card shows no kind. A new card gets it when you add it.
      </ReadyRow>
    ) : null
  }

  return (
    <MissingRow
      about="Such as verb, and its basic form."
      button="Write the kinds"
      failure={failure}
      isStarting={isStarting}
      name="kinds"
      onStart={start}
      price={describePrice(missing, PRICE_OF_KIND)}
      stopped={work.status === 'stopped' ? work : null}
      title={`${cards(missing)} ${missing === 1 ? 'shows' : 'show'} no kind of word`}
      untilThen="Your cards stay as they are until then."
    />
  )
}

function describeMissing({ empty, missing }: CardTextsSnapshot, language: MeaningLanguage): string {
  const count = missing[language]
  return empty > 0
    ? `${cards(count)} ${count === 1 ? 'has' : 'have'} no ${LANGUAGE_NAMES[language]} yet`
    : `${cards(count)} ${count === 1 ? 'is' : 'are'} still in ${LANGUAGE_NAMES[otherLanguage(language)]}`
}

function WritingRow({ name, title, work }: { name: string; title: string; work: { done: number; total: number } }) {
  return (
    <OfferRow button={<OfferButton working="Writing..." />} name={name} title={title}>
      <SentenceSquares className="my-1" done={work.done} isNew total={work.total} />
      <p aria-live="polite" className="text-(--soft)">
        {work.done} of {cards(work.total)}. You can leave this page.
      </p>
    </OfferRow>
  )
}

function ReadyRow({ children, name, title }: { children: ReactNode; name: string; title: string }) {
  return (
    <OfferRow
      name={name}
      title={
        <span className="flex items-center gap-2.5">
          <Check aria-hidden="true" className="size-[18px] shrink-0 text-(--red)" />
          {title}
        </span>
      }
    >
      <p className="text-(--soft)">{children}</p>
    </OfferRow>
  )
}

interface MissingRowProps {
  /** What the cards miss, when the title does not say enough. Then there is no room for "You can do it later." */
  about?: string
  button: string
  failure: string | null
  isStarting: boolean
  name: string
  onStart: () => Promise<void>
  /** Always for the cards that are left. */
  price: string
  stopped: StoppedWork | null
  title: string
  untilThen: string
}

/** The normal offer, or why Claude stopped. */
function MissingRow({ about, button, failure, isStarting, name, onStart, price, stopped, title, untilThen }: MissingRowProps) {
  const offer = stopped
    ? describeStop(stopped, price, untilThen)
    : {
        button,
        problem: null,
        text: [about, `${price[0]!.toUpperCase()}${price.slice(1)}, once.`, !about && 'You can do it later.'].filter(Boolean).join(' '),
      }
  const problem = failure ?? offer.problem
  return (
    <OfferRow
      button={
        <OfferButton onClick={() => void onStart()} working={isStarting && 'Writing...'}>
          {offer.button}
        </OfferButton>
      }
      name={name}
      title={title}
    >
      <p aria-live="polite" className="text-(--soft)">
        {problem ? <span className="font-medium text-(--red)">{problem}</span> : null} {offer.text}
      </p>
    </OfferRow>
  )
}

function describeStop({ done, reason, total }: StoppedWork, price: string, untilThen: string) {
  const problem = reason ?? `Sona stopped at ${done} of ${cards(total)}.`
  if (done === 0) {
    return { button: 'Try again', problem, text: untilThen }
  }

  const stay = done === 1 ? 'card stays' : 'cards stay'
  return {
    button: 'Write the rest',
    problem,
    text:
      reason === null
        ? `The ${done} ${stay}. The rest is ${price}.`
        : reason === NOT_GOOD_ANSWER
          ? `The other ${done} ${stay}. The rest is ${price}.`
          : `The ${done} ${stay}.`,
  }
}

/** From 641 px it has one height for all its texts, so nothing moves. */
function OfferRow({
  button,
  children,
  name,
  title,
}: {
  button?: ReactNode
  children: ReactNode
  name: string
  title: ReactNode
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-(--gridlo) py-3 tablet:min-h-24 tablet:flex-nowrap tablet:gap-x-8 tablet:py-1"
      data-row={name}
    >
      <div className="min-w-0 flex-1 max-tablet:basis-full">
        <p className="text-[17px] font-semibold">{title}</p>
        {children}
      </div>
      {button}
    </div>
  )
}

function OfferButton({
  children,
  ...props
}: {
  children?: ReactNode
  onClick?: () => void
  working?: string | false
}) {
  return (
    <Button className="max-tablet:w-full" {...props}>
      {children}
    </Button>
  )
}
