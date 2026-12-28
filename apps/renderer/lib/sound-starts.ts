import type { WordTiming } from '@sona/domain/content'

/** A part of a clip where something is heard. */
export interface SoundPart {
  startMs: number
  endMs: number
}

const STEP_MS = 5
/** Quieter than this part of the loudest moment is silence. */
const QUIET = 0.02
const SHORTEST_SOUND_MS = 20
/** A shorter silence is a part of speech: the stop in a hard sound. */
const SHORTEST_SILENCE_MS = 120
/** The service marks a word a little early or late. */
const MARK_MS = 60
/** A silence that begins later than this after the start of a word is inside that word. */
const WORD_BEGUN_MS = 100
/**
 * No word has such a long silence inside: the longest stop in 51 slow clips was 220 ms. So its time began too early, with
 * the end of the word before.
 */
const PAUSE_MS = 250
/** A shorter rest after a pause is only a small mistake in the time of the next word. */
const SHORTEST_WORD_MS = 200

export function findSounds(samples: Float32Array, sampleRate: number): SoundPart[] {
  // Not a fixed number of samples: at 44,100 a second that would be 2 ms too late after each second.
  const sampleAt = (step: number) => Math.round((step * STEP_MS * sampleRate) / 1000)
  const steps = Math.floor((samples.length * 1000) / sampleRate / STEP_MS)
  const loudness = Array.from({ length: steps }, (_, step) => {
    const from = sampleAt(step)
    const to = Math.min(sampleAt(step + 1), samples.length)
    let sum = 0
    for (let at = from; at < to; at += 1) {
      sum += samples[at]! ** 2
    }
    return Math.sqrt(sum / (to - from))
  })
  const smooth = loudness.map((value, step) => ((loudness[step - 1] ?? 0) + value + (loudness[step + 1] ?? 0)) / 3)
  const limit = smooth.reduce((loudest, value) => Math.max(loudest, value), 0) * QUIET

  const parts: SoundPart[] = []
  for (let step = 0; step < smooth.length; step += 1) {
    const start = step
    while (step < smooth.length && smooth[step]! > limit) {
      step += 1
    }
    if ((step - start) * STEP_MS < SHORTEST_SOUND_MS) {
      continue
    }
    const part = { startMs: start * STEP_MS, endMs: step * STEP_MS }
    const before = parts.at(-1)
    if (before && part.startMs - before.endMs < SHORTEST_SILENCE_MS) {
      before.endMs = part.endMs
    } else {
      parts.push(part)
    }
  }
  return parts
}

/**
 * The voice service counts the silence before a word as a part of that word, so the word is
 * marked too early. Here a word starts with its sound, and the word before it stays until then.
 */
export function waitForSound(timings: WordTiming[], sounds: SoundPart[]): WordTiming[] {
  const words = timings.map((word) => ({ ...word })).sort((a, b) => a.startMs - b.startMs)

  sounds.forEach(({ startMs }, index) => {
    const quietFrom = sounds[index - 1]?.endMs ?? 0
    const word = words[0] && (words.findLast((one) => one.startMs <= startMs + MARK_MS) ?? words[0])
    const isPause = word && startMs - quietFrom >= PAUSE_MS && word.endMs - startMs >= SHORTEST_WORD_MS
    if (word && startMs > word.startMs && startMs < word.endMs && (isPause || quietFrom - word.startMs <= WORD_BEGUN_MS)) {
      word.startMs = startMs
    }
  })

  return words.map((word, index) => {
    const next = words[index + 1]
    return next && next.startMs > word.startMs ? { ...word, endMs: next.startMs } : word
  })
}

/** Null when this browser cannot look into a clip. Then the times of the service stay. */
export async function readSounds(audioUrl: string): Promise<SoundPart[] | null> {
  if (typeof OfflineAudioContext === 'undefined') {
    return null
  }

  try {
    const response = await fetch(audioUrl)
    if (!response.ok) {
      return null
    }
    // It plays nothing, so it needs no tap.
    const audio = await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await response.arrayBuffer())
    return findSounds(audio.getChannelData(0), audio.sampleRate)
  } catch {
    return null
  }
}
