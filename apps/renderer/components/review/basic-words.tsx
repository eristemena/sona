'use client'

import { useKnownWordOnboarding } from '../../lib/use-known-word-onboarding'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'

/** Only before the first lesson, and only until it is answered. */
export function BasicWords() {
  const { addBasicWords, errorMessage, isAdding, message, shouldAsk } = useKnownWordOnboarding()

  if (!shouldAsk && !message) {
    return null
  }

  return (
    <section className="sheet px-5 py-7 tablet:px-8">
      <h2 className="section-title">Do you know some words already?</h2>
      {message ? (
        <p className="mt-3" role="status">
          {message}
        </p>
      ) : (
        <>
          <p className="mt-3">
            Add the basic words of your level. Sona then does not make cards for them. You can do this later in
            Settings.
          </p>
          <Button className="mt-5" onClick={() => void addBasicWords()} working={isAdding && 'Adding...'}>
            Add basic words
          </Button>
          {errorMessage ? (
            <ErrorMessage className="mt-4" help="Try again.">
              {errorMessage}
            </ErrorMessage>
          ) : null}
        </>
      )}
    </section>
  )
}
