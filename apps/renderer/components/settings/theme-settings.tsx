'use client'

import { Volume2 } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { KNOWN_WORD_SEED_PACKS_BY_ID } from '@sona/domain/content/known-word-seeds'
import type { SaveStudyPreferencesInput } from '@sona/domain/contracts/window-sona'
import {
  MAX_ROUND_SIZE,
  STUDY_KOREAN_LEVEL_OPTIONS,
  DEFAULT_SPEECH_SPEED,
  type ReadingPreferences,
  type SpeechSpeed,
  type StudyKoreanLevel,
} from '@sona/domain/settings/study-preferences'
import { PAID_CALLS_PER_DAY, PAID_CALLS_PER_HOUR } from '@sona/domain/settings/paid-limit'
import type { ThemePreferenceMode } from '@sona/domain/settings/theme-preference'

import { AFTER_LINE_OPTIONS } from '../../lib/after-line'
import { useIsPhone } from '../../lib/use-is-phone'
import { usePageTitle } from '../../lib/use-page-title'
import { useThemePreference } from '../../lib/use-theme-preference'
import { cn } from '../../lib/utils'
import { explainError } from '../../lib/web-api'
import { Button } from '../ui/button'
import { ChoiceButtons } from '../ui/choice-buttons'
import { ErrorMessage, LoadError } from '../ui/error-message'
import { Loading } from '../ui/loading'
import { Question } from '../ui/question'
import { Switch } from '../ui/switch'

const PAPER_OPTIONS: Array<{ value: ThemePreferenceMode; label: string }> = [
  { value: 'light', label: 'Paper' },
  { value: 'dark', label: 'Blackboard' },
]

const SPEED_OPTIONS: Array<{ value: SpeechSpeed; label: string }> = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
]

const SHEET =
  'sheet px-5 pb-10 pt-[26px] max-tablet:flex-1 max-tablet:shadow-none tablet:px-10 tablet:py-9 desktop:px-14 desktop:py-10'
/** On a phone the choices share the full width. */
const WIDE_CHOICE = 'max-tablet:w-full max-tablet:*:flex-auto max-tablet:*:px-2'

interface SettingsDraft {
  roundSize: number
  koreanLevel: StudyKoreanLevel
  annotationCacheDays: number
}

type Service = 'voice' | 'claude'

/** What stands under the name of a row. A problem is red. */
interface RowText {
  text: string
  isProblem: boolean
}

const ok = (text: string): RowText => ({ text, isProblem: false })
const problem = (text: string): RowText => ({ text, isProblem: true })

const SAVE_DELAY_MS = 250

export function ThemeSettings() {
  usePageTitle('Settings')
  const isPhone = useIsPhone()
  const { themePreference, setThemePreference } = useThemePreference()
  const [draft, setDraft] = useState<SettingsDraft | null>(null)
  const [saved, setSaved] = useState<SettingsDraft | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveFailure, setSaveFailure] = useState<{ group: 'study' | 'ai'; text: string } | null>(null)
  const [paperFailure, setPaperFailure] = useState<string | null>(null)
  const [reading, setReading] = useState<ReadingPreferences>({
    squares: true,
    keepPlaying: true,
    speed: DEFAULT_SPEECH_SPEED,
  })
  const [readingFailure, setReadingFailure] = useState<Partial<Record<keyof ReadingPreferences, string>>>({})
  const [voiceName, setVoiceName] = useState('')
  const [voiceText, setVoiceText] = useState<RowText | null>(null)
  const [knownWordsText, setKnownWordsText] = useState<RowText | null>(null)
  const [answersText, setAnswersText] = useState<RowText | null>(null)
  const [keys, setKeys] = useState<Record<Service, { isSet: boolean; result: RowText | null }>>({
    voice: { isSet: false, result: null },
    claude: { isSet: false, result: null },
  })
  const [logOutFailure, setLogOutFailure] = useState<string | null>(null)
  const [running, setRunning] = useState<Service | 'listen' | 'known-words' | 'answers' | 'logout' | null>(null)
  const [question, setQuestion] = useState<'known-words' | 'answers' | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const isOpen = useRef(true)
  /** "Listen" waits for this, so it always has the speed on the screen. */
  const speedSave = useRef<Promise<void>>(Promise.resolve())

  const load = useCallback(async () => {
    setLoadError(null)

    try {
      const snapshot = await window.sona.settings.getStudyPreferences()
      if (!isOpen.current) {
        return
      }

      const loaded: SettingsDraft = {
        roundSize: snapshot.roundSize,
        koreanLevel: snapshot.koreanLevel as StudyKoreanLevel,
        annotationCacheDays: snapshot.annotationCacheDays,
      }
      setDraft(loaded)
      setSaved(loaded)
      setReading({ squares: snapshot.squares, keepPlaying: snapshot.keepPlaying, speed: snapshot.speed })
      setVoiceName(snapshot.voiceName)
      setKeys({
        voice: { isSet: snapshot.voiceKeyStatus.configured, result: null },
        claude: { isSet: snapshot.textKeyStatus.configured, result: null },
      })
    } catch (error) {
      if (isOpen.current) {
        setLoadError(explainError(error, 'Settings could not be loaded.'))
      }
    }
  }, [])

  useEffect(() => {
    isOpen.current = true
    void load()

    return () => {
      isOpen.current = false
      audioRef.current?.pause()
      audioRef.current = null
    }
  }, [load])

  useEffect(() => {
    if (!draft || !saved || JSON.stringify(draft) === JSON.stringify(saved)) {
      return
    }

    const timeoutId = window.setTimeout(async () => {
      setSaveFailure(null)

      try {
        const result = await window.sona.settings.saveStudyPreferences(draft satisfies SaveStudyPreferencesInput)
        const normalized: SettingsDraft = {
          roundSize: result.roundSize,
          koreanLevel: result.koreanLevel as StudyKoreanLevel,
          annotationCacheDays: result.annotationCacheDays,
        }
        setSaved(normalized)
        // A newer change stays, and is saved next.
        setDraft((current) => (current === draft ? normalized : current))
      } catch (error) {
        setSaveFailure({
          group: draft.annotationCacheDays === saved.annotationCacheDays ? 'study' : 'ai',
          text: explainError(error, 'This change was not saved.'),
        })
      }
    }, SAVE_DELAY_MS)

    return () => window.clearTimeout(timeoutId)
  }, [draft, saved])

  if (loadError) {
    return (
      <section className={SHEET}>
        <h1 className="title mb-5">Settings</h1>
        <LoadError message={loadError} onRetry={() => void load()} />
      </section>
    )
  }

  if (!draft) {
    return <Loading className="sheet h-[60vh] max-tablet:flex-1 max-tablet:shadow-none" />
  }

  const change = (part: Partial<SettingsDraft>) =>
    setDraft((current) => (current ? { ...current, ...part } : current))
  const levelLabel = STUDY_KOREAN_LEVEL_OPTIONS.find((option) => option.id === draft.koreanLevel)?.label
  const account = window.sona.account

  function renderSaveFailure(group: 'study' | 'ai') {
    return saveFailure?.group === group ? (
      <div className="flex flex-wrap items-center gap-4 border-t border-(--gridlo) py-4">
        <ErrorMessage>{saveFailure.text}</ErrorMessage>
        <Button onClick={() => change({})}>Try again</Button>
      </div>
    ) : null
  }

  const readingText = (name: keyof ReadingPreferences, text: string) => {
    const failure = readingFailure[name]
    return failure ? problem(failure) : ok(text)
  }

  function renderKeyRow(service: Service, title: string) {
    const { isSet, result } = keys[service]
    const isRefused = result?.isProblem === true && /refused the key/.test(result.text)
    const text = result ?? (isSet ? ok('The key is set.') : problem('The key is not set.'))

    return (
      <Row
        help={account && (!isSet || isRefused) ? howToChangeKey(window.location.hostname, service, isSet) : null}
        text={text}
        title={title}
      >
        {isSet ? (
          <Button
            aria-label={`Test ${title}`}
            onClick={() => void testKey(service)}
            working={running === service && 'Testing...'}
          >
            Test
          </Button>
        ) : null}
      </Row>
    )
  }

  return (
    <section className={SHEET}>
      {/* On a wide window the menu says it already. */}
      <h1 className="title mb-7 tablet:sr-only">Settings</h1>

      {/* The order on a phone. On a computer they stand in two columns. */}
      <div className="grid gap-x-[72px] gap-y-11 desktop:grid-cols-2 desktop:items-start">
        <Group title="Reading">
          <Row isWide text={paperFailure ? problem(paperFailure) : ok('Light or dark')} title="Paper">
            <ChoiceButtons
              className={WIDE_CHOICE}
              label="Paper"
              onChange={(mode) => void choosePaper(mode)}
              options={[...PAPER_OPTIONS, { value: 'system', label: isPhone ? 'Same as phone' : 'Same as computer' }]}
              value={themePreference}
            />
          </Row>
          <Row text={readingText('squares', 'Off shows normal lines of text')} title="Squares in lessons">
            <Switch
              checked={reading.squares}
              label="Squares in lessons"
              onChange={(squares) => void changeReading({ squares })}
            />
          </Row>
          <Row isWide text={readingText('keepPlaying', 'What the voice does in a lesson')} title="After each line">
            <ChoiceButtons
              className={WIDE_CHOICE}
              label="After each line"
              onChange={(keepPlaying) => void changeReading({ keepPlaying })}
              options={AFTER_LINE_OPTIONS}
              value={reading.keepPlaying}
            />
          </Row>
          <Row text={readingText('speed', 'In lessons and in review')} title="Speech speed">
            <ChoiceButtons
              label="Speech speed"
              onChange={(speed) => {
                speedSave.current = changeReading({ speed })
              }}
              options={SPEED_OPTIONS}
              value={reading.speed}
            />
          </Row>
          <Row text={voiceText ?? ok(`${voiceName}, a Korean man`)} title="Voice">
            <Button onClick={() => void listen()} working={running === 'listen' && 'Loading...'}>
              <Volume2 aria-hidden="true" className="size-[18px]" />
              Listen
            </Button>
          </Row>
        </Group>

        <Group title="Study">
          <Row text={ok('A small number is easier to start')} title="First cards on Today">
            <Stepper
              label="First cards on Today"
              max={MAX_ROUND_SIZE}
              min={1}
              onChange={(roundSize) => change({ roundSize })}
              suffix="cards"
              value={draft.roundSize}
            />
          </Row>
          <Row isWide text={ok('Used for words you already know')} title="My Korean level">
            <ChoiceButtons
              className={WIDE_CHOICE}
              label="My Korean level"
              onChange={(koreanLevel) => change({ koreanLevel })}
              options={STUDY_KOREAN_LEVEL_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
              value={draft.koreanLevel}
            />
          </Row>
          <Row text={knownWordsText ?? ok('Add the basic words of your level again')} title="Known words">
            <Button onClick={() => setQuestion('known-words')}>Add again</Button>
          </Row>
          {renderSaveFailure('study')}
        </Group>

        <Group className="desktop:col-start-2 desktop:row-start-2" title="AI use">
          {/* Only a server has a limit. */}
          {account ? (
            <Row text={ok('Saved answers and saved audio do not count')} title="Limit for new AI and audio">
              <p className="shrink-0 text-right">
                <span className="block">{PAID_CALLS_PER_HOUR} in one hour</span>
                <span className="block">{PAID_CALLS_PER_DAY} in one day</span>
              </p>
            </Row>
          ) : null}
          <Row
            text={ok(isPhone ? 'Days until Sona asks again' : 'Then Sona asks the AI again')}
            title="Remember word answers"
          >
            <Stepper
              label="Remember word answers"
              max={90}
              min={1}
              onChange={(annotationCacheDays) => change({ annotationCacheDays })}
              suffix="days"
              value={draft.annotationCacheDays}
            />
          </Row>
          <Row text={answersText ?? ok('Cards and lessons stay')} title="Saved word answers">
            <Button onClick={() => setQuestion('answers')} variant="danger">
              Clear
            </Button>
          </Row>
          {renderSaveFailure('ai')}
        </Group>

        <Group
          className="desktop:col-start-1 desktop:row-start-2"
          title={account ? 'Connections and login' : 'Connections'}
        >
          {renderKeyRow('claude', 'AI for words and grammar')}
          {renderKeyRow('voice', 'Voice service')}
          {account ? (
            <Row
              text={logOutFailure ? problem(logOutFailure) : ok('Stays logged in for 30 days after the last use')}
              title="This device"
            >
              <Button onClick={() => void logOut(account.logOut)} working={running === 'logout' && 'Logging out...'}>
                Log out
              </Button>
            </Row>
          ) : null}
        </Group>
      </div>

      <Question
        noLabel="Cancel"
        onNo={() => setQuestion(null)}
        onYes={() => void addKnownWords()}
        open={question === 'known-words'}
        title="Add the basic words again?"
        working={running === 'known-words' && 'Adding...'}
        yesLabel="Add again"
        yesVariant="primary"
      >
        Sona adds the {levelLabel} words to the words you know. Words you already have stay.
      </Question>

      <Question
        noLabel="Keep them"
        onNo={() => setQuestion(null)}
        onYes={() => void clearAnswers()}
        open={question === 'answers'}
        title="Clear the saved word answers?"
        working={running === 'answers' && 'Clearing...'}
        yesLabel="Clear"
      >
        Sona asks the AI again for each word, and for the English of each lesson. Your cards and lessons stay.
      </Question>
    </section>
  )

  async function choosePaper(mode: ThemePreferenceMode) {
    setPaperFailure(null)

    try {
      await setThemePreference(mode)
    } catch (error) {
      setPaperFailure(explainError(error, 'This change was not saved.'))
    }
  }

  async function changeReading(change: Partial<ReadingPreferences>) {
    const name = Object.keys(change)[0] as keyof ReadingPreferences
    const before = reading[name]
    setReading((current) => ({ ...current, ...change }))
    setReadingFailure((current) => ({ ...current, [name]: undefined }))

    try {
      await window.sona.settings.saveReadingPreferences(change)
    } catch (error) {
      setReading((current) => ({ ...current, [name]: before }))
      setReadingFailure((current) => ({ ...current, [name]: explainError(error, 'This change was not saved.') }))
    }
  }

  async function testKey(service: Service) {
    setRunning(service)

    let result: RowText
    try {
      const { validateTextKey, validateVoiceKey } = window.sona.settings
      const { ok: works, message } = await (service === 'voice' ? validateVoiceKey() : validateTextKey())
      result = works ? ok(message) : problem(message)
    } catch (error) {
      result = problem(explainError(error, 'The key could not be tested.'))
    }

    setKeys((current) => ({ ...current, [service]: { ...current[service], result } }))
    setRunning(null)
  }

  async function listen() {
    setRunning('listen')
    setVoiceText(null)

    try {
      await speedSave.current
      const { ok: isReady, message, audioDataUrl } = await window.sona.settings.previewVoice()
      if (!isOpen.current) {
        return
      }
      if (!isReady || !audioDataUrl) {
        setVoiceText(problem(message))
        return
      }

      audioRef.current?.pause()
      const audio = new Audio(audioDataUrl)
      audioRef.current = audio
      audio.onended = () => setVoiceText(null)
      setVoiceText(ok(message))
      await audio.play().catch(() => setVoiceText(problem('Your browser did not play the audio. Try again.')))
    } catch (error) {
      setVoiceText(problem(explainError(error, 'The voice could not be played.')))
    } finally {
      setRunning(null)
    }
  }

  async function addKnownWords() {
    const pack = draft && KNOWN_WORD_SEED_PACKS_BY_ID.get(draft.koreanLevel)
    if (!pack) {
      return
    }

    setRunning('known-words')

    try {
      const { insertedCount } = await window.sona.review.completeKnownWordOnboarding({
        seedPackId: pack.id,
        selectedWords: pack.words,
      })
      setKnownWordsText(
        ok(insertedCount === 0 ? 'You have all of them already.' : `${insertedCount} words added.`),
      )
    } catch (error) {
      setKnownWordsText(problem(explainError(error, 'The words were not added.')))
    } finally {
      setRunning(null)
      setQuestion(null)
    }
  }

  async function clearAnswers() {
    setRunning('answers')

    try {
      const { removedEntries } = await window.sona.settings.clearAnnotationCache()
      setAnswersText(ok(removedEntries === 0 ? 'There are no saved answers.' : 'The saved answers are gone.'))
    } catch (error) {
      setAnswersText(problem(explainError(error, 'The saved answers were not cleared.')))
    } finally {
      setRunning(null)
      setQuestion(null)
    }
  }

  async function logOut(send: () => Promise<void>) {
    setRunning('logout')
    setLogOutFailure(null)

    try {
      await send()
    } catch (error) {
      setLogOutFailure(explainError(error, 'You are still logged in. Try again.'))
    } finally {
      setRunning(null)
    }
  }
}

function Group({ children, className, title }: { children: ReactNode; className?: string; title: string }) {
  return (
    <section className={className}>
      <h2 className="section-title mb-3">{title}</h2>
      {children}
    </section>
  )
}

function Row({
  children,
  help,
  isWide = false,
  text,
  title,
}: {
  children: ReactNode
  /** On a phone the control stands under the text. */
  isWide?: boolean
  help?: string | null
  text: RowText
  title: string
}) {
  return (
    <div
      className="flex min-h-[78px] flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-(--gridlo) py-3 tablet:gap-x-8"
      data-row={title}
    >
      <div className={cn('min-w-0 flex-[1_1_130px]', isWide && 'max-tablet:basis-full')}>
        <p className="text-[17px] font-semibold">{title}</p>
        <p
          aria-live="polite"
          className={cn(text.isProblem ? 'font-medium text-(--red)' : 'text-(--soft)')}
        >
          {text.text}
        </p>
        {help ? <p className="text-(--soft)">{help}</p> : null}
      </div>
      {children}
    </div>
  )
}

function Stepper({
  label,
  max,
  min,
  onChange,
  suffix,
  value,
}: {
  label: string
  max: number
  min: number
  onChange: (value: number) => void
  suffix: string
  value: number
}) {
  const suffixId = useId()
  const [inputValue, setInputValue] = useState(() => String(value))
  const button = 'grid size-11 place-items-center border-[1.5px] border-(--edge) text-[22px] leading-none hover:bg-(--gridlo)'

  useEffect(() => {
    setInputValue(String(value))
  }, [value])

  return (
    <div className="flex items-center gap-3">
      <div className="flex">
        <button
          aria-label={`Decrease ${label}`}
          className={button}
          onClick={() => onChange(Math.max(min, value - 1))}
          type="button"
        >
          −
        </button>
        <input
          aria-describedby={suffixId}
          aria-label={label}
          className="h-11 w-16 border-y-[1.5px] border-(--edge) bg-transparent text-center text-[19px] font-semibold"
          inputMode="numeric"
          onChange={(event) => {
            setInputValue(event.target.value)

            const parsedValue = Number.parseInt(event.target.value, 10)
            if (Number.isFinite(parsedValue)) {
              onChange(Math.max(min, Math.min(max, parsedValue)))
            }
          }}
          type="text"
          value={inputValue}
        />
        <button
          aria-label={`Increase ${label}`}
          className={button}
          onClick={() => onChange(Math.min(max, value + 1))}
          type="button"
        >
          +
        </button>
      </div>
      <span className="text-(--soft) max-tablet:sr-only" id={suffixId}>
        {suffix}
      </span>
    </div>
  )
}

/** Sona on this computer has its own setup. A server gets its keys from the Keychain of the Mac. */
export function howToChangeKey(hostname: string, service: Service, isSet: boolean): string {
  return ['localhost', '127.0.0.1'].includes(hostname)
    ? 'Run npm run web:setup and start Sona again.'
    : `Save a ${isSet ? 'new ' : ''}key in the Keychain of your Mac. Then run npm run server:${service}-key`
}
