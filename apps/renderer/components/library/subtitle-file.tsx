import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'

import { cn } from '../../lib/utils'
import { Button } from '../ui/button'
import { ErrorMessage } from '../ui/error-message'

const MAX_BYTES = 1_000_000

export interface ReadFile {
  name: string
  content: string
}

/** The reason when Sona cannot use this file. */
function checkFile({ name, size }: File): string | null {
  if (!/\.srt$/i.test(name)) {
    return 'Choose a subtitle file that ends with .srt.'
  }
  if (size === 0) {
    return 'The file is empty.'
  }
  return size > MAX_BYTES ? 'The file is larger than 1 MB. Choose a smaller one.' : null
}

interface SubtitleFileProps {
  file: ReadFile | null
  /** `null` when the new file is not good. */
  onChange: (file: ReadFile | null) => void
}

export function SubtitleFile({ file, onChange }: SubtitleFileProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const lastFile = useRef<File | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  async function take(chosen: File | undefined) {
    if (!chosen) {
      return
    }

    lastFile.current = chosen
    onChange(null)
    let reason = checkFile(chosen)
    let content = ''
    if (!reason) {
      try {
        content = await chosen.text()
        reason = content.trim() ? null : 'The file is empty.'
      } catch {
        reason = 'Sona could not read this file.'
      }
    }

    // A newer file came while this one was loading.
    if (lastFile.current !== chosen) {
      return
    }
    setErrorMessage(reason)
    if (!reason) {
      onChange({ name: chosen.name, content })
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setIsDragging(false)
    void take(event.dataTransfer.files[0])
  }

  function onSelect(event: ChangeEvent<HTMLInputElement>) {
    void take(event.target.files?.[0])
    // The same file can be chosen again.
    event.target.value = ''
  }

  return (
    <div>
      <p className="mb-2 text-[17px] font-semibold">Subtitle file</p>
      <div
        className={cn(
          'flex min-h-[110px] flex-wrap items-center gap-x-6 gap-y-2 border-[1.5px] border-(--edge) px-5 py-5 tablet:min-h-[150px] tablet:px-8',
          isDragging && 'border-(--ink) bg-(--gridlo)',
        )}
        data-drop
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDrop={onDrop}
      >
        <input
          accept=".srt"
          aria-label="Subtitle file"
          className="sr-only"
          onChange={onSelect}
          ref={inputRef}
          tabIndex={-1}
          type="file"
        />
        <Button className="min-h-12 px-5" onClick={() => inputRef.current?.click()}>
          Choose a file
        </Button>
        {file ? (
          <span aria-live="polite" className="min-w-0 font-medium">
            {file.name}
          </span>
        ) : (
          <span className="text-(--soft) max-tablet:hidden">or drop a Korean .srt file here</span>
        )}
      </div>
      {errorMessage ? <ErrorMessage className="mt-3 text-[17px]">{errorMessage}</ErrorMessage> : null}
    </div>
  )
}
