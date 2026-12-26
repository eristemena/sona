'use client'

import { BookOpen, House, Layers, Settings, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import type { NavigationDestination, NavigationDestinationId } from '@sona/domain/contracts/shell-bootstrap'

import { getNextNavigationDestination } from '../../lib/navigation'
import { useFreshNumbers } from '../../lib/use-return'
import { cn } from '../../lib/utils'
import { Logo } from '../ui/logo'

const ICONS: Record<NavigationDestinationId, LucideIcon> = {
  dashboard: House,
  library: BookOpen,
  review: Layers,
  settings: Settings,
}

interface MainMenuProps {
  /** `null` on a page that does not exist. */
  activeDestination: NavigationDestinationId | null
  navigation: NavigationDestination[]
  /** `null` when it could not be loaded. */
  reviewDueCount: number | null
  onSelect: (destinationId: NavigationDestinationId) => void
}

/** At the top of the page. On a phone, the same buttons stand at the bottom. */
export function MainMenu({ activeDestination, navigation, reviewDueCount, onSelect }: MainMenuProps) {
  const buttons = useRef<Partial<Record<NavigationDestinationId, HTMLButtonElement | null>>>({})

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return
    }

    event.preventDefault()
    const next = getNextNavigationDestination(activeDestination, event.key === 'ArrowRight' ? 'next' : 'previous')
    onSelect(next)
    buttons.current[next]?.focus()
  }

  return (
    <header className="order-last shrink-0 border-t border-(--line) bg-(--paper) pb-(--edge-bottom) tablet:order-none tablet:border-0 tablet:bg-transparent tablet:pb-0">
      <div className="mx-auto flex h-(--bar-row) w-full max-w-[1440px] items-center gap-9 tablet:h-[68px] tablet:px-8 desktop:px-12">
        <Logo className="hidden h-8 bg-(--paper) tablet:block" />
        <nav aria-label="Main menu" className="grid w-full grid-cols-4 tablet:flex tablet:w-auto tablet:gap-[30px]">
          {navigation.map(({ id, label }) => {
            const isActive = id === activeDestination
            const Icon = ICONS[id]
            const dueCount = id === 'review' && reviewDueCount ? reviewDueCount : null

            return (
              <button
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'grid min-h-14 justify-items-center content-center gap-[3px] whitespace-nowrap rounded-[3px] text-[13px] font-medium focus-visible:-outline-offset-2 tablet:flex tablet:min-h-11 tablet:items-center tablet:text-[16px] tablet:focus-visible:outline-offset-0',
                  isActive ? 'text-(--red) tablet:font-semibold tablet:text-(--ink)' : 'text-(--soft) hover:text-(--ink)',
                )}
                key={id}
                onClick={() => onSelect(id)}
                onKeyDown={handleKeyDown}
                ref={(element) => {
                  buttons.current[id] = element
                }}
                type="button"
              >
                <Icon aria-hidden="true" className="size-[23px] tablet:hidden" />
                <span>
                  <span className={cn(isActive && 'tablet:shadow-[0_3px_0_var(--red)]')}>{label}</span>
                  {dueCount ? <span className="ml-[5px] text-(--red)">{dueCount}</span> : null}
                </span>
              </button>
            )
          })}
        </nav>
        <Today className="ml-auto hidden whitespace-nowrap text-(--soft) min-[740px]:block" />
      </div>
    </header>
  )
}

/** The page is built on another day, so the date is known only after it loads. */
export function Today({ className, short = false }: { className?: string; short?: boolean }) {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => setNow(new Date()), [])
  // A phone keeps the page open for days.
  useFreshNumbers(() => setNow(new Date()))

  const parts = new Intl.DateTimeFormat('en-GB', { weekday: short ? 'short' : 'long', day: 'numeric', month: 'long' })
  const today = now ? parts.format(now).replace(',', '') : ''

  return <span className={className}>{today}</span>
}
