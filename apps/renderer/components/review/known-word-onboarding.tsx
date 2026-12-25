'use client'

import type { KnownWordOnboardingStatus } from '@sona/domain/contracts/content-review'

import { Button } from '../ui/button'

interface KnownWordOnboardingProps {
  status: KnownWordOnboardingStatus
  isCompleting: boolean
  onComplete: (seedPackId: string) => Promise<void>
}

export function KnownWordOnboarding({ status, isCompleting, onComplete }: KnownWordOnboardingProps) {
  if (!status.shouldOnboard || status.availableSeedPacks.length === 0) {
    return null
  }

  return (
    <section aria-labelledby="known-words-title" className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
      <h2 className="section-title" id="known-words-title">
        Do you know some words already?
      </h2>
      <p className="mt-2 max-w-[640px] text-(--soft)">
        Choose the words you already know. Sona then does not make cards for them. You can change this later.
      </p>
      <ul className="mt-5">
        {status.availableSeedPacks.map((pack) => (
          <li
            className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-(--gridlo) py-4"
            key={pack.id}
          >
            <span>
              <span className="block text-[17px] font-semibold">{pack.label}</span>
              <span className="text-(--soft)">{pack.wordCount} words. {pack.description}.</span>
            </span>
            <Button
              aria-label={`Add these words: ${pack.label}`}
              onClick={() => void onComplete(pack.id)}
              working={isCompleting && 'Adding...'}
            >
              Add these words
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
