'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'

import { splitTextParagraphs } from '@sona/domain/content/paragraphs'
import { splitSongLines, splitSongParagraphs } from '@sona/domain/content/song-lines'
import type {
  LibraryLesson,
  RequiredDifficultyLevel,
  SaveContentResult,
} from '@sona/domain/contracts/content-library'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { addAddress, go, goBack, type Way } from '../../lib/address'
import { getPartCountLabel, getSpaceCountLabel } from '../../lib/content-library-filters'
import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import type { SaveLesson } from '../../lib/use-content-library'
import { useIsPhone } from '../../lib/use-is-phone'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ChoiceButtons } from '../ui/choice-buttons'
import { ErrorMessage, LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'
import { KoreanText } from '../ui/korean-text'
import { Question } from '../ui/question'
import { CardLessonForm } from './card-lesson-form'
import { SentenceCount } from './sentence-count'
import { SubtitleFile, type ReadFile } from './subtitle-file'

export const WAYS: Array<{ id: Way; name: string; text: string }> = [
  { id: 'sentences', name: 'Make practice sentences', text: 'You choose a topic' },
  { id: 'cards', name: 'From your cards', text: 'The words you reviewed last' },
  { id: 'text', name: 'Paste Korean text', text: 'An article or a post' },
  { id: 'song', name: 'Paste a song', text: 'Each line stays one line' },
  { id: 'web', name: 'From a web page', text: 'Give the address of an article' },
  { id: 'file', name: 'Subtitle file', text: 'A Korean .srt from a drama' },
]

const LEVELS = (
  [
    [1, '초급', 'TOPIK 1 to 2'],
    [2, '중급', 'TOPIK 3 to 4'],
    [3, '고급', 'TOPIK 5 to 6'],
  ] as const
).map(([value, name, text]) => ({
  value,
  label: (
    <span className="grid tablet:text-left">
      <span className="font-ko text-[21px] font-bold leading-[1.3] tablet:text-[24px]" lang="ko">
        {name}
      </span>
      <span className="font-normal max-tablet:text-[14px]">{text}</span>
    </span>
  ),
}))

/** One main field: large, with a black line. */
const mainFieldClassName =
  'block w-full min-w-0 rounded-none border-b-2 border-(--ink) bg-transparent outline-none focus-visible:shadow-[0_1px_0_var(--ink)]'

const panelClassName =
  'flex flex-1 flex-col gap-8 tablet:gap-9 tablet:pt-8 desktop:gap-10 desktop:px-14 desktop:py-[52px] min-[1440px]:pl-[60px] min-[1440px]:pr-16'

interface AddLessonPageProps {
  /** To name the lesson that has the same text. */
  lessons: LibraryLesson[]
  /** `isOpen` is false when the learner did not wait for it. */
  onAdded: (id: string, isOpen: boolean) => void
  onBack: () => void
  /** A lesson from the cards. The server saved it already. */
  onCardLessonReady: (id: string) => void
  onSave: SaveLesson
  /** From the address. */
  way: Way | null
}

/** Six ways to add a lesson, one at a time. On a phone, the ways come first and then the fields. */
export function AddLessonPage({
  lessons,
  onAdded,
  onBack,
  onCardLessonReady,
  onSave,
  way: chosenWay,
}: AddLessonPageProps) {
  const isPhone = useIsPhone()
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(10)
  const [text, setText] = useState('')
  const [address, setAddress] = useState('')
  const [file, setFile] = useState<ReadFile | null>(null)
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<RequiredDifficultyLevel>(1)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  /** Set when the same lesson exists already. The next click saves it again. */
  const [duplicate, setDuplicate] = useState<{ message: string; canMove: boolean } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const topicRef = useRef<HTMLInputElement | null>(null)
  const isOpen = useRef(true)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  const deferredText = useDeferredValue(text)
  // A subtitle file is still on the computer.
  const hasNewText = [text, address, topic, title].some((value) => value.trim() !== '')
  const isLoginEnded = useUnsavedText(hasNewText, isSaving)

  const isFirstStep = isPhone && chosenWay === null
  const way = chosenWay ?? 'sentences'
  const isSong = way === 'song'
  // As the server cuts it.
  const lines = useMemo(
    () => (isSong ? splitSongParagraphs(deferredText) : splitTextParagraphs(deferredText)),
    [deferredText, isSong],
  )
  const spaceCount = lines.filter(({ startsParagraph }) => startsParagraph).length

  // The button that had the focus is gone on a phone.
  useEffect(() => {
    if (isPhone) {
      headingRef.current?.focus()
    } else {
      topicRef.current?.focus()
    }
  }, [isPhone, isFirstStep])

  const forgetMessages = useCallback(() => {
    setErrorMessage(null)
    setDuplicate(null)
  }, [])
  // Also after Back in the browser.
  useEffect(forgetMessages, [chosenWay, forgetMessages])

  /** For the fields that decide what is in the lesson. */
  function change<Value>(set: (value: Value) => void) {
    return (value: Value) => {
      set(value)
      forgetMessages()
    }
  }

  const shared = {
    difficulty,
    confirmDuplicate: duplicate !== null,
    ...(title.trim() ? { title: title.trim() } : {}),
  }
  const form: {
    isReady: boolean
    /** What the title is when the field is empty. */
    title: string
    button: string
    working: string
    failure: string
    send: (contentApi: WindowSona['content']) => Promise<SaveContentResult>
  } = {
    sentences: {
      isReady: topic.trim() !== '',
      title: topic.trim() ? topic.trim().charAt(0).toUpperCase() + topic.trim().slice(1) : 'Uses the topic',
      button: `Make ${count} sentences`,
      working: `Making ${count} sentences...`,
      failure: 'Sona could not make the sentences right now.',
      send: (contentApi: WindowSona['content']) =>
        contentApi.generatePracticeSentences({ topic: topic.trim(), sentenceCount: count, ...shared }),
    },
    text: {
      isReady: text.trim() !== '',
      title: 'Uses the first sentence',
      button: 'Save the text',
      working: 'Saving...',
      failure: 'The text was not saved.',
      send: (contentApi: WindowSona['content']) => contentApi.createArticleFromPaste({ text, ...shared }),
    },
    song: {
      isReady: splitSongLines(text).length > 0,
      title: 'Uses the first line',
      button: 'Save the song',
      working: 'Saving...',
      failure: 'The song was not saved.',
      send: (contentApi: WindowSona['content']) =>
        contentApi.createArticleFromPaste({ text, isSong: true, ...shared }),
    },
    web: {
      isReady: address.trim() !== '',
      title: 'Uses the title of the page',
      button: 'Get the article',
      working: 'Getting the article...',
      failure: 'Sona could not get this page.',
      send: (contentApi: WindowSona['content']) =>
        contentApi.createArticleFromUrl({ url: address.trim(), ...shared }),
    },
    file: {
      isReady: file !== null,
      title: 'Uses the name of the file',
      button: 'Add the subtitles',
      working: 'Adding the subtitles...',
      failure: 'The subtitles were not added.',
      send: (contentApi: WindowSona['content']) =>
        contentApi.importSrt({ fileName: file?.name ?? '', fileContent: file?.content ?? '', ...shared }),
    },
    // It has no fields here, and its own button.
  }[way === 'cards' ? 'sentences' : way]

  async function save() {
    setIsSaving(true)
    setErrorMessage(null)
    const result = await onSave(form.send, form.failure)
    setIsSaving(false)

    if (result.ok) {
      onAdded(result.item.id, isOpen.current)
    } else if (result.reason === 'duplicate-warning') {
      const all = lessons.filter(({ id }) => result.matchingItemIds.includes(id))
      const canMove = (lesson: LibraryLesson) => lesson.sourceType !== 'generated'
      const same = all.find((lesson) => lesson.isSong) ?? all.find(canMove) ?? all[0]
      setDuplicate({
        message: `You have this text already${same ? `, in the lesson “${same.title}”` : ''}.`,
        canMove: isSong && same !== undefined && !same.isSong && canMove(same),
      })
    } else {
      setDuplicate(null)
      // A login that ended has its own message.
      setErrorMessage(hasLoginEnded() ? null : result.message)
    }
  }

  function stepBack() {
    if (isPhone && chosenWay !== null) {
      goBack(addAddress())
    } else if (hasNewText && !isSaving) {
      setIsLeaving(true)
    } else {
      onBack()
    }
  }

  const isLimit = way === 'sentences' && errorMessage?.startsWith('You reached the limit')
  const error = isLoginEnded ? (
    <LoginEndedMessage />
  ) : errorMessage ? (
    <ErrorMessage
      className="text-[17px]"
      help={isLimit ? 'Your topic stays here. You can still paste text or use a subtitle file.' : null}
    >
      {errorMessage}
    </ErrorMessage>
  ) : null

  const ways = (
    <div
      aria-label="Ways to add a lesson"
      className="grid gap-x-10 max-desktop:border-b max-desktop:border-(--grid) max-tablet:border-b-0 tablet:grid-cols-2 desktop:grid-cols-1"
      role="group"
    >
      {WAYS.map(({ id, name, text: help }) => {
        const isChosen = !isFirstStep && id === way

        return (
          <button
            aria-pressed={isChosen}
            className="group flex items-center justify-between gap-4 border-t border-(--gridlo) py-5 text-left tablet:py-3 desktop:py-5 desktop:pr-6"
            key={id}
            // On a phone it is a page of its own.
            onClick={() => go(addAddress(id), { replace: !isPhone })}
            type="button"
          >
            <span className="min-w-0">
              <span
                className={cn(
                  'block text-[19px] font-semibold group-hover:text-(--red) desktop:text-[20px]',
                  isChosen && 'text-(--red)',
                )}
              >
                {name}
              </span>
              <span className="block text-(--soft)">{help}</span>
            </span>
            <ArrowRight
              aria-hidden="true"
              className={cn('size-[22px] shrink-0 tablet:hidden', isChosen && 'text-(--red) desktop:block desktop:size-6')}
            />
          </button>
        )
      })}
    </div>
  )

  return (
    <>
      <header className="flex h-[60px] shrink-0 items-center px-3 tablet:h-[68px] tablet:px-0">
        <Button className="font-medium tablet:-ml-2" onClick={stepBack} variant="plain">
          <ArrowLeft aria-hidden="true" className="size-5" />
          {isPhone && chosenWay !== null ? 'Add a lesson' : 'Library'}
        </Button>
      </header>

      <section
        aria-label="Add a lesson"
        className="sheet flex flex-1 flex-col px-5 pb-[calc(28px+var(--edge-bottom))] pt-[26px] tablet:px-11 tablet:py-7 desktop:grid desktop:grid-cols-[minmax(0,360px)_minmax(0,1fr)] desktop:p-0 min-[1440px]:grid-cols-[430px_minmax(0,1fr)]"
      >
        <div className="desktop:border-r desktop:border-(--grid) desktop:pl-10 desktop:pt-12 min-[1440px]:pl-14">
          <h1
            className="mb-5 font-ko text-[28px] font-bold leading-[1.25] tablet:text-[36px] desktop:mb-[30px]"
            ref={headingRef}
            tabIndex={-1}
          >
            {isPhone && chosenWay !== null ? WAYS.find(({ id }) => id === way)!.name : 'Add a lesson'}
          </h1>
          {!isPhone || isFirstStep ? ways : null}
        </div>

        {isFirstStep ? null : way === 'cards' ? (
          <div className={panelClassName}>
            <CardLessonForm onReady={onCardLessonReady} />
          </div>
        ) : (
          <div className={panelClassName}>
            {way === 'sentences' ? (
              <>
                <div>
                  <Field label={<span className="text-[17px]">What should it be about?</span>}>
                    <input
                      className={cn(mainFieldClassName, 'py-2 font-ko text-[24px] font-bold tablet:text-[32px]')}
                      maxLength={1000}
                      onChange={(event) => change(setTopic)(event.target.value)}
                      ref={topicRef}
                      type="text"
                      value={topic}
                    />
                  </Field>
                  <p className="mt-2.5 text-(--soft)">
                    English, Indonesian or Korean. For example: subway directions, weekend plans.
                  </p>
                </div>
                <SentenceCount onChange={change(setCount)} value={count} />
              </>
            ) : way === 'text' || isSong ? (
              <div>
                <Field label={<span className="text-[17px]">{isSong ? 'Song text' : 'Korean text'}</span>}>
                  <textarea
                    className={cn(
                      mainFieldClassName,
                      'h-[200px] resize-none py-2 font-ko text-[20px] leading-[1.75] tablet:h-[236px] tablet:text-[22px]',
                    )}
                    lang="ko"
                    onChange={(event) => change(setText)(event.target.value)}
                    value={text}
                  />
                </Field>
                <p className="mt-2.5 min-h-6 text-(--soft)">
                  {lines.length > 0 ? (
                    <>
                      <span className="text-(--ink)">
                        {getPartCountLabel({ isSong }, lines.length)}
                        {spaceCount > 0 ? `, ${getSpaceCountLabel(spaceCount)}` : null}.
                      </span>{' '}
                    </>
                  ) : null}
                  {isSong ? 'Each line stays one line. ' : null}An empty line makes a space.
                </p>
              </div>
            ) : way === 'web' ? (
              <div>
                <Field label={<span className="text-[17px]">Address of the article</span>}>
                  <input
                    className={cn(mainFieldClassName, 'py-2.5 text-[19px] tablet:text-[22px]')}
                    onChange={(event) => change(setAddress)(event.target.value)}
                    type="url"
                    value={address}
                  />
                </Field>
                {error ? <div className="mt-3">{error}</div> : null}
              </div>
            ) : (
              <SubtitleFile file={file} onChange={change(setFile)} />
            )}

            <div>
              <p className="mb-2 text-[17px] font-semibold">Level</p>
              <ChoiceButtons
                className="max-tablet:*:flex-1 tablet:*:w-[205px] tablet:*:justify-start tablet:*:px-5 tablet:*:py-3.5 desktop:*:w-[210px]"
                label="Level"
                onChange={setDifficulty}
                options={LEVELS}
                value={difficulty}
              />
            </div>

            <div>
              <Field
                label={
                  <span className="text-[17px]">
                    Title <span className="font-normal text-(--soft)">(optional)</span>
                  </span>
                }
              >
                <input
                  aria-describedby={isSong ? 'song-title-help' : undefined}
                  className={cn(fieldClassName, 'text-[18px]')}
                  maxLength={300}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={form.title}
                  type="text"
                  value={title}
                />
              </Field>
              {isSong ? (
                <p className="mt-2 text-(--soft)" id="song-title-help">
                  For example: Title - Singer
                </p>
              ) : null}
            </div>

            <div className="space-y-4 max-tablet:mt-auto">
              {duplicate ? (
                <ErrorMessage
                  className="text-[17px]"
                  help={
                    duplicate.canMove ? (
                      <span className="text-[16px]">
                        You can move that lesson: choose “Move to Songs” in its menu in the Library.
                      </span>
                    ) : null
                  }
                >
                  <KoreanText>{duplicate.message}</KoreanText>
                </ErrorMessage>
              ) : null}
              {way === 'web' ? null : error}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button
                  className="max-tablet:w-full"
                  disabled={!form.isReady}
                  onClick={() => void save()}
                  variant="primary"
                  working={isSaving && form.working}
                >
                  {duplicate ? 'Save it again' : form.button}
                </Button>
                {way === 'sentences' && !error ? (
                  <p className="text-(--soft) max-tablet:hidden">
                    New words go to your cards only when you add them.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </section>

      <Question
        noLabel="Keep writing"
        onNo={() => setIsLeaving(false)}
        onYes={onBack}
        open={isLeaving}
        title="Leave without saving?"
        yesLabel="Leave"
      >
        Your text will be lost.
      </Question>
    </>
  )
}
