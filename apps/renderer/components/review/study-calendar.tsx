import type { StudyDays } from '@sona/domain/content/home-dashboard'

import { cn } from '../../lib/utils'

const countDays = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))

/** The days of this month. A day with study has a circle. An empty day has nothing. */
export function StudyCalendar({ studyDays }: { studyDays: StudyDays }) {
  const { last, thisMonth, today, total } = studyDays
  const [year, month, dayOfToday] = today.split('-').map(Number) as [number, number, number]
  const studied = new Set(thisMonth.map((day) => Number(day.slice(8))))
  const days = Array.from({ length: countDays(year, month) }, (_, index) => index + 1)

  return (
    <section
      aria-label="Study days"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 max-tablet:hidden desktop:flex-nowrap"
    >
      <h2 className="shrink-0 font-semibold">{formatDay(today, { month: 'long' })}</h2>
      <ol className="flex min-w-0 pr-px max-desktop:order-last max-desktop:w-full desktop:max-w-[900px] desktop:flex-1">
        {days.map((day) => (
          <li
            aria-current={day === dayOfToday ? 'date' : undefined}
            className={cn(
              '-mr-px grid h-[30px] min-w-0 flex-1 place-items-center border border-(--cal) text-[13px] font-medium text-(--soft)',
              day === dayOfToday && 'relative z-1 border-(--red) bg-(--paper) text-(--red)',
            )}
            key={day}
          >
            <span className="relative grid aspect-square w-full max-w-6 place-items-center">
              {day}
              {studied.has(day) ? (
                <>
                  <svg
                    aria-hidden="true"
                    className="absolute inset-0"
                    fill="none"
                    stroke="var(--red)"
                    strokeLinecap="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 2.5C5 2 1.8 7 2.2 12.4C2.6 18.5 7.5 22 12.8 21.6C18.6 21.2 22 16.8 21.6 11.4C21.2 6 16.8 2.2 10.6 2.8" />
                  </svg>
                  <span className="sr-only">, studied</span>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-(--soft) desktop:ml-auto desktop:whitespace-nowrap">
        {total === 0 ? (
          'A day counts after your first card.'
        ) : (
          <>
            {total} study {total === 1 ? 'day' : 'days'} so far.
            {last && !studied.has(dayOfToday) ? (
              <span className="hidden min-[1440px]:inline">
                {' '}
                Last study {formatDay(last, { day: 'numeric', month: 'long' })}.
              </span>
            ) : null}
          </>
        )}
      </p>
    </section>
  )
}
