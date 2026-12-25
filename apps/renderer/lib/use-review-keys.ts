'use client'

import { useEffect } from 'react'

import type { ReviewRating } from '@sona/domain/content'

const RATINGS: Record<string, ReviewRating> = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' }

interface ReviewKeys {
  /** Space opens the answer. */
  onOpen: (() => void) | null
  /** 1 to 4 rate the card. */
  onRate: ((rating: ReviewRating) => void) | null
}

export function useReviewKeys({ onOpen, onRate }: ReviewKeys) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null

      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest('input, textarea, select, [contenteditable]') ||
        document.querySelector('[role="dialog"], [role="alertdialog"]')
      ) {
        return
      }

      const rating = RATINGS[event.key]
      if (rating && onRate) {
        onRate(rating)
      } else if (event.key === ' ' && onOpen && !target?.closest('button, a')) {
        // Otherwise space also moves the page.
        event.preventDefault()
        onOpen()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onOpen, onRate])
}
