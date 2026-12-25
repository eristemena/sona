'use client'

import { useId, useRef, useState, type ChangeEvent } from 'react'

import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  SaveContentResult,
} from '@sona/domain/contracts/content-library'

import { hasLoginEnded, useUnsavedText } from '../../lib/unsaved-text'
import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ChoiceButtons, LEVEL_OPTIONS } from '../ui/choice-buttons'
import { Dialog } from '../ui/dialog'
import { ErrorMessage, LoginEndedMessage } from '../ui/error-message'
import { Field, fieldClassName } from '../ui/field'

type AddContentMode = 'subtitle' | 'article-paste' | 'article-scrape' | 'generated'

const MIN_GENERATED_SENTENCE_COUNT = 5
const MAX_GENERATED_SENTENCE_COUNT = 30
const DEFAULT_GENERATED_SENTENCE_COUNT = 10
const MAX_SUBTITLE_FILE_BYTES = 1_000_000

const MODE_OPTIONS: Array<{ id: AddContentMode; label: string; description: string }> = [
  { id: 'subtitle', label: 'Subtitle file', description: 'A Korean .srt file from your computer.' },
  { id: 'article-paste', label: 'Paste Korean text', description: 'Any text that you copied.' },
  { id: 'article-scrape', label: 'From a web page', description: 'Sona gets the text from an address.' },
  { id: 'generated', label: 'Make practice sentences', description: 'You choose the topic and the level.' },
]

interface AddContentDialogProps {
  onClose: () => void
  onSubmitArticlePaste: (input: CreateArticleFromPasteInput) => Promise<SaveContentResult>
  onSubmitArticleUrl: (input: CreateArticleFromUrlInput) => Promise<SaveContentResult>
  onSubmitGenerated: (input: GeneratePracticeSentencesInput) => Promise<SaveContentResult>
  onSubmitSubtitle: (input: ImportSrtInput) => Promise<SaveContentResult>
}

/** Every time it opens, it starts empty. */
export function AddContentDialog({
  onClose,
  onSubmitArticlePaste,
  onSubmitArticleUrl,
  onSubmitGenerated,
  onSubmitSubtitle,
}: AddContentDialogProps) {
  const sentenceCountHelpId = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [mode, setMode] = useState<AddContentMode>('subtitle')
  const [selectedFile, setSelectedFile] = useState<{ name: string; content: string } | null>(null)
  const [articleText, setArticleText] = useState('')
  const [articleUrl, setArticleUrl] = useState('')
  const [topic, setTopic] = useState('')
  const [title, setTitle] = useState('')
  const [sentenceCount, setSentenceCount] = useState(DEFAULT_GENERATED_SENTENCE_COUNT)
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(1)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  /** Set when the same lesson exists already. The next click saves it again. */
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // A subtitle file is still on the computer.
  const isLoginEnded = useUnsavedText(
    [articleText, articleUrl, topic, title].some((text) => text.trim() !== ''),
  )

  function chooseMode(nextMode: AddContentMode) {
    setMode(nextMode)
    setErrorMessage(null)
    setDuplicateMessage(null)
  }

  function send(): Promise<SaveContentResult> {
    const trimmedTitle = title.trim()
    const shared = { difficulty, confirmDuplicate: duplicateMessage !== null }
    const named = trimmedTitle ? { ...shared, title: trimmedTitle } : shared

    switch (mode) {
      case 'subtitle':
        return onSubmitSubtitle({
          fileName: selectedFile?.name ?? '',
          fileContent: selectedFile?.content ?? '',
          ...named,
        })
      case 'article-paste':
        return onSubmitArticlePaste({ text: articleText, ...named })
      case 'article-scrape':
        return onSubmitArticleUrl({ url: articleUrl, ...named })
      case 'generated':
        return onSubmitGenerated({ topic, sentenceCount, ...shared })
    }
  }

  async function submit() {
    setIsSubmitting(true)
    setErrorMessage(null)
    const result = await send()
    setIsSubmitting(false)

    if (result.ok) {
      onClose()
      return
    }

    if (result.reason === 'duplicate-warning') {
      setDuplicateMessage(result.message)
      return
    }

    setDuplicateMessage(null)
    // A login that ended has its own message.
    setErrorMessage(hasLoginEnded() ? null : result.message)
  }

  async function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setErrorMessage(null)
    setDuplicateMessage(null)
    setSelectedFile(null)

    try {
      if (file.size === 0) {
        setErrorMessage('The file is empty.')
      } else if (file.size > MAX_SUBTITLE_FILE_BYTES) {
        setErrorMessage('The file is larger than 1 MB. Choose a smaller one.')
      } else {
        setSelectedFile({ name: file.name, content: await file.text() })
      }
    } catch {
      setErrorMessage('Sona could not read this file.')
    } finally {
      event.target.value = ''
    }
  }

  function handleSentenceCountChange(event: ChangeEvent<HTMLInputElement>) {
    const nextValue = Number(event.target.value)

    if (!Number.isFinite(nextValue)) {
      return
    }

    setSentenceCount(
      Math.min(MAX_GENERATED_SENTENCE_COUNT, Math.max(MIN_GENERATED_SENTENCE_COUNT, Math.trunc(nextValue))),
    )
  }

  const forms = {
    subtitle: { ready: Boolean(selectedFile?.content.trim()), label: 'Add the subtitles', working: 'Adding...' },
    'article-paste': { ready: articleText.trim() !== '', label: 'Save the text', working: 'Saving...' },
    'article-scrape': { ready: articleUrl.trim() !== '', label: 'Get the page', working: 'Getting the page...' },
    generated: {
      ready: topic.trim() !== '',
      label: `Make ${sentenceCount} sentences`,
      working: `Making ${sentenceCount} sentences...`,
    },
  }
  const form = forms[mode]
  const error = isLoginEnded ? (
    <LoginEndedMessage />
  ) : errorMessage ? (
    <ErrorMessage>{errorMessage}</ErrorMessage>
  ) : null

  return (
    <Dialog
      className="w-[min(100vw-24px,820px)]"
      hasCloseButton
      onClose={onClose}
      open
      title="Add a lesson"
    >
      <div
        aria-label="Ways to add a lesson"
        className="mt-6 grid gap-x-6 tablet:grid-cols-2"
        role="group"
      >
        {MODE_OPTIONS.map((option) => {
          const isActive = option.id === mode

          return (
            <button
              aria-pressed={isActive}
              className={cn(
                'border-l-[3px] px-4 py-2.5 text-left',
                isActive ? 'border-(--red)' : 'border-(--line) hover:bg-(--gridlo)',
              )}
              key={option.id}
              onClick={() => chooseMode(option.id)}
              type="button"
            >
              <span className={cn('block text-[17px]', isActive ? 'font-semibold' : 'font-medium')}>
                {option.label}
              </span>
              <span className="block text-(--soft)">{option.description}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-7 grid gap-6">
        {mode === 'subtitle' ? (
          <div className="flex flex-wrap items-center gap-4">
            <input
              accept=".srt"
              aria-label="Subtitle file"
              className="sr-only"
              onChange={(event) => void handleFileSelection(event)}
              ref={fileInputRef}
              tabIndex={-1}
              type="file"
            />
            <Button onClick={() => fileInputRef.current?.click()}>Choose a file</Button>
            <span className="min-w-0 text-(--soft)">{selectedFile?.name ?? 'No file yet.'}</span>
          </div>
        ) : null}

        {mode === 'article-paste' ? (
          <Field label="Korean text">
            <textarea
              className={cn(fieldClassName, 'min-h-44 leading-[1.7]')}
              lang="ko"
              onChange={(event) => setArticleText(event.target.value)}
              placeholder="Paste the text here"
              value={articleText}
            />
          </Field>
        ) : null}

        {mode === 'article-scrape' ? (
          <div>
            <Field label="Address">
              <input
                className={fieldClassName}
                onChange={(event) => setArticleUrl(event.target.value)}
                placeholder="https://example.com/korean-article"
                type="url"
                value={articleUrl}
              />
            </Field>
            {error ? <div className="mt-3">{error}</div> : null}
          </div>
        ) : null}

        {mode === 'generated' ? (
          <>
            <Field label="Topic">
              <input
                className={fieldClassName}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="Ordering coffee, the subway, plans for the weekend"
                type="text"
                value={topic}
              />
            </Field>
            <div>
              <Field label="Number of sentences">
                <input
                  aria-describedby={sentenceCountHelpId}
                  className={fieldClassName}
                  max={MAX_GENERATED_SENTENCE_COUNT}
                  min={MIN_GENERATED_SENTENCE_COUNT}
                  onChange={handleSentenceCountChange}
                  type="number"
                  value={sentenceCount}
                />
              </Field>
              <p className="mt-2 text-(--soft)" id={sentenceCountHelpId}>
                From {MIN_GENERATED_SENTENCE_COUNT} to {MAX_GENERATED_SENTENCE_COUNT}.
              </p>
            </div>
          </>
        ) : (
          <Field label="Title">
            <input
              className={fieldClassName}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="You can leave this empty"
              type="text"
              value={title}
            />
          </Field>
        )}

        <div>
          <p className="mb-2 font-semibold">Level</p>
          <ChoiceButtons label="Level" onChange={setDifficulty} options={LEVEL_OPTIONS} value={difficulty} />
        </div>
      </div>

      {duplicateMessage ? (
        <p className="mt-6 font-medium" role="status">
          {duplicateMessage}
        </p>
      ) : null}
      {error && mode !== 'article-scrape' ? <div className="mt-6">{error}</div> : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <Button
          disabled={!form.ready}
          onClick={() => void submit()}
          variant="primary"
          working={isSubmitting && form.working}
        >
          {duplicateMessage ? 'Save it again' : form.label}
        </Button>
        <Button className="min-h-[54px] px-[26px]" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Dialog>
  )
}
