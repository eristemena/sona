'use client'

import { Bar, BarChart, LabelList, ResponsiveContainer } from 'recharts'

import type { WeeklyActivityPoint } from '@sona/domain/content/home-dashboard'

interface WeeklyActivityChartProps {
  points: WeeklyActivityPoint[]
}

function formatDayLabel(date: string) {
  const parsed = new Date(`${date}T12:00:00`)
  return parsed.toLocaleDateString('en-GB', { weekday: 'short' })
}

export function WeeklyActivityChart({ points }: WeeklyActivityChartProps) {
  return (
    <>
      <div aria-hidden="true">
        <div className="h-44 w-full">
          <ResponsiveContainer>
            <BarChart barCategoryGap="28%" data={points} margin={{ top: 24, right: 0, bottom: 0, left: 0 }}>
              <Bar dataKey="cardsReviewed" fill="var(--red)" isAnimationActive={false}>
                <LabelList
                  dataKey="cardsReviewed"
                  fill="var(--ink)"
                  formatter={(value) => value || ''}
                  position="top"
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 grid grid-cols-7 text-center text-[13px] font-medium text-(--soft)">
          {points.map((point) => (
            <span className={point.isToday ? 'font-semibold text-(--red)' : undefined} key={point.date}>
              {formatDayLabel(point.date)}
            </span>
          ))}
        </div>
      </div>
      <ul className="sr-only">
        {points.map((point) => (
          <li key={point.date}>
            {formatDayLabel(point.date)}: {point.cardsReviewed} {point.cardsReviewed === 1 ? 'card' : 'cards'}
          </li>
        ))}
      </ul>
    </>
  )
}
