'use client'

import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { describePrice, NOT_GOOD_ANSWER, type CardTextsSnapshot } from '@sona/domain/content/card-texts'
import { LANGUAGE_NAMES, otherLanguage, type MeaningLanguage } from '@sona/domain/content/meaning-language'

import { useCardTexts } from '../../lib/use-card-texts'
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

/** The choice of the language, and under it the cards that miss it. */
export function MeaningRows({ saved }: { saved: MeaningLanguage }) {
  const [language, setLanguage] = useState(saved)
  const [failure, setFailure] = useState<string | null>(null)

  async function choose(next: MeaningLanguage) {
    const before = language
    setLanguage(next)
    setFailure(null)
    try {
      await window.sona.settings.setMeaningLanguage(next)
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
    return (
      <OfferRow button={<OfferButton working="Writing..." />} title={`Claude writes the ${LANGUAGE_NAMES[work.language]}`}>
        <SentenceSquares className="my-1" done={work.done} isNew total={work.total} />
        <p aria-live="polite" className="text-(--soft)">
          {work.done} of {cards(work.total)}. You can leave this page.
        </p>
      </OfferRow>
    )
  }

  if (missing[language] === 0) {
    return isReady ? (
      <OfferRow
        title={
          <span className="flex items-center gap-2.5">
            <Check aria-hidden="true" className="size-[18px] shrink-0 text-(--red)" />
            {all === 1 ? `Your card is in ${name}` : `All ${all} cards are in ${name}`}
          </span>
        }
      >
        <p className="text-(--soft)">A new card gets its {name} when you add it.</p>
      </OfferRow>
    ) : null
  }

  const { button, problem: reason, text } = describeOffer(snapshot, language)
  return (
    <OfferRow
      button={
        <OfferButton onClick={() => void start()} working={isStarting && 'Writing...'}>
          {button}
        </OfferButton>
      }
      title={describeMissing(snapshot, language)}
    >
      <p aria-live="polite" className="text-(--soft)">
        {failure || reason ? <span className="font-medium text-(--red)">{failure ?? reason}</span> : null} {text}
      </p>
    </OfferRow>
  )
}

function describeMissing({ empty, missing }: CardTextsSnapshot, language: MeaningLanguage): string {
  const count = missing[language]
  return empty > 0
    ? `${cards(count)} ${count === 1 ? 'has' : 'have'} no ${LANGUAGE_NAMES[language]} yet`
    : `${cards(count)} ${count === 1 ? 'is' : 'are'} still in ${LANGUAGE_NAMES[otherLanguage(language)]}`
}

/** The normal offer, or why Claude stopped. The price is always for the cards that are left. */
function describeOffer({ missing, work }: CardTextsSnapshot, language: MeaningLanguage) {
  const price = describePrice(missing[language])
  if (work.status !== 'stopped' || work.language !== language) {
    return {
      button: `Write ${LANGUAGE_NAMES[language]}`,
      problem: null,
      text: `${price[0]!.toUpperCase()}${price.slice(1)}, once. You can do it later.`,
    }
  }

  const { done, reason, total } = work
  const problem = reason ?? `Sona stopped at ${done} of ${cards(total)}.`
  if (done === 0) {
    return { button: 'Try again', problem, text: `Your cards show ${LANGUAGE_NAMES[otherLanguage(language)]} until then.` }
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
function OfferRow({ button, children, title }: { button?: ReactNode; children: ReactNode; title: ReactNode }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-(--gridlo) py-3 tablet:min-h-24 tablet:flex-nowrap tablet:gap-x-8 tablet:py-1"
      data-row="cards"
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
