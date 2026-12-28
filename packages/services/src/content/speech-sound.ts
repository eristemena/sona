/** What the voice service sends: WAV, one channel, 16 bit. It can be measured without a decoder. */
const RATE = 24_000
const MP3_KBIT = 96
const PER_MS = RATE / 1000
/** The sound is measured every 10 ms, in pieces of 40 ms. */
const STEP = 10 * PER_MS
const PIECE = 40 * PER_MS
/** The pitch of a voice, from 400 down to 70 Hz, as the time between two waves. */
const SHORTEST_WAVE = 60
const LONGEST_WAVE = 340

/** The mean loudness of every clip. The voice is louder one time than another. */
const LOUDNESS_DB = -20
const MAX_PEAK = 0.9
/** Bluetooth headphones can lose the start of a sound that begins at once. */
const LEAD_MS = 250
/** An MP3 plays a little silence first, which comes from the format. */
const MP3_DELAY_MS = 46

export interface MeasuredSound {
  /** 0 to 1. How much one wave looks like the next one: lower is rougher. Only for tries of the same text. */
  clear: number
  /** The mean of the parts that are not silence, in decibels. */
  loudness: number
  /** The silence at the start. */
  leadMs: number
}

const FADE = Float64Array.from({ length: PIECE }, (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (PIECE - 1)))
/** The fade alone makes a longer wave look less equal. This takes it out again. */
const FADE_EFFECT = Float64Array.from({ length: LONGEST_WAVE }, (_, wave) => compare(FADE, wave) / compare(FADE, 0))

/** How equal a piece is to itself, some samples later. */
function compare(piece: Float64Array, later: number): number {
  let sum = 0
  for (let index = 0; index + later < piece.length; index += 1) {
    sum += piece[index]! * piece[index + later]!
  }
  return sum
}

/** The samples, from -1 to 1, or null when this is no WAV file with a sound. */
export function readWav(file: Uint8Array): Float64Array | null {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  // After the first 12 bytes come parts, each with a name of 4 letters and its length.
  for (let start = 12; start + 8 <= file.length; ) {
    const length = view.getUint32(start + 4, true)
    start += 8
    if (String.fromCharCode(...file.subarray(start - 8, start - 4)) === 'data') {
      const count = Math.floor(Math.min(length, file.length - start) / 2)
      return Float64Array.from({ length: count }, (_, index) => view.getInt16(start + 2 * index, true) / 32_768)
    }
    start += length + (length % 2)
  }
  return null
}

/** Null when there is only silence. */
export function measureSound(samples: Float64Array): MeasuredSound | null {
  const levels = Array.from({ length: Math.floor(samples.length / STEP) }, (_, step) => {
    const power = samples.subarray(step * STEP, (step + 1) * STEP).reduce((sum, sample) => sum + sample * sample, 0)
    return 20 * Math.log10(Math.sqrt(power / STEP) + 1e-6)
  })
  const loudest = Math.max(...levels)
  if (!(loudest > -60)) {
    return null
  }

  const equal: number[] = []
  for (let step = 0; step * STEP + PIECE < samples.length; step += 1) {
    if (levels[Math.min(step + 2, levels.length - 1)]! >= loudest - 20) {
      equal.push(measurePiece(samples.subarray(step * STEP, step * STEP + PIECE)))
    }
  }
  const spoken = levels.filter((level) => level > loudest - 35)
  return {
    clear: mean(equal),
    loudness: mean(spoken),
    leadMs: levels.findIndex((level) => level > loudest - 35) * 10,
  }
}

function measurePiece(piece: Float64Array): number {
  const middle = mean(piece)
  const faded = FADE.map((fade, index) => (piece[index]! - middle) * fade)
  const whole = compare(faded, 0) + 1e-12
  let best = 0
  for (let wave = SHORTEST_WAVE; wave < LONGEST_WAVE; wave += 1) {
    best = Math.max(best, compare(faded, wave) / whole / (FADE_EFFECT[wave]! + 1e-3))
  }
  return best
}

function mean(values: ArrayLike<number>): number {
  let sum = 0
  for (let index = 0; index < values.length; index += 1) {
    sum += values[index]!
  }
  return values.length ? sum / values.length : 0
}

/** As loud as every clip, but never so loud that a peak is cut, and with some silence first. */
export function toSamples(samples: Float64Array, { loudness, leadMs }: MeasuredSound): Int16Array {
  const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)
  const volume = Math.min(10 ** ((LOUDNESS_DB - loudness) / 20), MAX_PEAK / peak)
  const silence = addedSilence(leadMs) * PER_MS
  const louder = new Int16Array(silence + samples.length)
  samples.forEach((sample, index) => {
    louder[silence + index] = Math.round(sample * volume * 32_767)
  })
  return louder
}

const addedSilence = (leadMs: number) => Math.max(0, LEAD_MS - leadMs)

export interface ChosenClip {
  audioData: Uint8Array
  durationMs: number
  /** How many tries had a sound. */
  tries: number
  /** Which one it is. */
  index: number
  /** How much later each word is than in the file of the service. */
  laterMs: number
}

/** The cleanest of some tries of the same text, as an MP3. Null when none of them has a sound. */
export async function chooseClip(files: Uint8Array[]): Promise<ChosenClip | null> {
  const sounds = files
    .flatMap((file, index) => {
      const samples = readWav(file)
      const measured = samples && measureSound(samples)
      return measured ? [{ samples, measured, index }] : []
    })
    .sort((one, other) => other.measured.clear - one.measured.clear)
  const [best] = sounds
  if (!best) {
    return null
  }

  // Loaded at the first new clip, so Sona starts fast and small.
  const { Mp3Encoder } = await import('@breezystack/lamejs')
  const encoder = new Mp3Encoder(1, RATE, MP3_KBIT)
  const parts = [encoder.encodeBuffer(toSamples(best.samples, best.measured)), encoder.flush()]
  const audioData = new Uint8Array(Buffer.concat(parts.map((part) => new Uint8Array(part))))
  return {
    audioData,
    durationMs: Math.round(audioData.byteLength / (MP3_KBIT / 8)),
    tries: sounds.length,
    index: best.index,
    laterMs: addedSilence(best.measured.leadMs) + MP3_DELAY_MS,
  }
}
