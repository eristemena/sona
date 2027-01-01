'use client'

import { Plus } from 'lucide-react'

import type { StudyDays } from '@sona/domain/content/home-dashboard'

import { useHomeDashboard } from '../../lib/use-home-dashboard'
import { usePageTitle } from '../../lib/use-page-title'
import { Today } from '../shell/main-menu'
import { Button } from '../ui/button'
import { LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { Logo } from '../ui/logo'
import { PracticeSquares } from '../ui/practice-squares'
import { BasicWords } from './basic-words'
import { StudyCalendar } from './study-calendar'
import { TodaySheets, type TodayActions } from './today-sheets'

/** All practice of today: the cards, the lesson and the exercises. */
export function HomeDashboardScreen({ isAfterLesson = false, ...actions }: TodayActions & { isAfterLesson?: boolean }) {
  const { snapshot, errorMessage, reload } = useHomeDashboard()
  usePageTitle('Today')

  if (errorMessage) {
    return (
      <>
        <PhoneTop />
        <section className="sheet px-5 py-7 tablet:px-10 tablet:py-9">
          <h1 className="title mb-5">Today</h1>
          <LoadError message={errorMessage} onRetry={() => void reload()} />
        </section>
      </>
    )
  }

  if (!snapshot) {
    return (
      <>
        <PhoneTop />
        <Loading className="sheet h-[60vh]" />
      </>
    )
  }

  const { firstCard, lesson, studyDays } = snapshot
  const isFirstUse = !firstCard && !lesson

  return (
    <>
      <PhoneTop />
      <div className="flex flex-col desktop:min-h-[calc(100dvh-112px-var(--edge-bottom))]">
        {isFirstUse ? (
          <FirstUse onAddLesson={actions.onAddLesson} />
        ) : (
          <>
            <h1 className="text-[19px] max-desktop:sr-only desktop:pb-[18px] desktop:pt-1.5">{describeWelcome(studyDays)}</h1>
            <TodaySheets actions={actions} isAfterLesson={isAfterLesson} snapshot={snapshot} />
          </>
        )}
        <StudyCalendar studyDays={studyDays} />
      </div>
    </>
  )
}

/** A phone has no menu at the top. */
function PhoneTop() {
  return (
    <div className="mb-4 flex items-center justify-between tablet:hidden">
      <Logo className="h-8 bg-(--paper)" />
      <Today className="text-(--soft)" short />
    </div>
  )
}

function FirstUse({ onAddLesson }: { onAddLesson: () => void }) {
  return (
    <div className="grid flex-1 content-start gap-3.5 tablet:mb-6 tablet:gap-6 desktop:grid-cols-[minmax(0,1fr)_380px] desktop:items-start desktop:tall:content-stretch desktop:tall:items-stretch min-[1440px]:grid-cols-[minmax(0,1fr)_412px]">
      <section className="sheet flex min-w-0 flex-col px-5 pb-4 pt-[18px] tablet:px-9 tablet:py-9 desktop:px-14 desktop:py-11">
        <h1 className="text-[17px] tablet:text-[19px]">Welcome to Sona.</h1>
        <div className="my-auto pb-3 pt-3.5 tablet:py-9">
          <PracticeSquares
            className="[--square:77px] tablet:[--square:clamp(77px,min(13vw,24dvh),186px)]"
            size="var(--square)"
            word="시작"
          />
          <p className="pen mt-6 text-[60px] tablet:text-[92px]">start</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 tablet:gap-y-3">
          <Button className="max-tablet:w-full" onClick={onAddLesson} variant="primary">
            <Plus aria-hidden="true" className="size-5" />
            Add your first lesson
          </Button>
          <p className="max-w-[300px]">Sona can write one for you, or you bring your own Korean text.</p>
        </div>
      </section>
      <div className="flex min-w-0 flex-col gap-3.5 tablet:gap-6">
        <BasicWords />
      </div>
    </div>
  )
}

function describeWelcome({ last, thisMonth, today }: StudyDays): string {
  const daysAgo = last && !thisMonth.includes(today) ? (Date.parse(today) - Date.parse(last)) / 86_400_000 : 0
  return daysAgo > 1 ? 'Welcome back. This is for today.' : 'This is for today.'
}
