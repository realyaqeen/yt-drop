// Pure DSP helpers for BPM and musical-key detection.
// No external dependencies: FFT, onset envelope, tempo autocorrelation and
// chroma / Krumhansl-Schmuckler key profiles all live here.

export interface AnalysisResult {
  bpm: number | null
  key: string | null
}

// ---------------------------------------------------------------------------
// Radix-2 iterative FFT (Cooley-Tukey), power-of-two size.
// Twiddle factors are precomputed once so per-frame work is cheap.
// ---------------------------------------------------------------------------
export class FFT {
  private readonly n: number
  private readonly tableRe: Float64Array
  private readonly tableIm: Float64Array

  constructor(n: number) {
    if ((n & (n - 1)) !== 0) throw new Error(`FFT size must be a power of two, got ${n}`)
    this.n = n
    this.tableRe = new Float64Array(n / 2)
    this.tableIm = new Float64Array(n / 2)
    for (let k = 0; k < n / 2; k++) {
      const angle = (-2 * Math.PI * k) / n
      this.tableRe[k] = Math.cos(angle)
      this.tableIm[k] = Math.sin(angle)
    }
  }

  // In-place transform of re/im (length === n).
  transform(re: Float64Array, im: Float64Array): void {
    const n = this.n

    // Bit-reversal permutation
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1
      for (; j & bit; bit >>= 1) j ^= bit
      j ^= bit
      if (i < j) {
        let t = re[i]
        re[i] = re[j]
        re[j] = t
        t = im[i]
        im[i] = im[j]
        im[j] = t
      }
    }

    for (let len = 2; len <= n; len <<= 1) {
      const step = n / len
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < len / 2; k++) {
          const twIdx = k * step
          const wRe = this.tableRe[twIdx]
          const wIm = this.tableIm[twIdx]
          const a = i + k
          const b = a + len / 2
          const vRe = re[b] * wRe - im[b] * wIm
          const vIm = re[b] * wIm + im[b] * wRe
          re[b] = re[a] - vRe
          im[b] = im[a] - vIm
          re[a] += vRe
          im[a] += vIm
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Tempo detection: spectral-flux onset envelope + weighted autocorrelation.
// ---------------------------------------------------------------------------
export interface TempoResult {
  bpm: number | null
}

const MIN_BPM = 60
const MAX_BPM = 200
const TARGET_BPM = 120 // broad preference toward a "musical" octave

export function detectTempo(onset: Float64Array, hopDuration: number): number | null {
  if (onset.length < 8) return null

  // Gentle log compression so quiet transients still count.
  const logEnv = new Float64Array(onset.length)
  for (let i = 0; i < onset.length; i++) {
    logEnv[i] = Math.log(1 + Math.max(0, onset[i]))
  }

  // Smooth with a short moving average so integer-lag autocorrelation still
  // catches the peak when the true beat period falls between hops.
  const SMOOTH = 3
  const envelope = new Float64Array(logEnv.length)
  for (let i = 0; i < logEnv.length; i++) {
    let sum = 0
    let n = 0
    for (let k = -SMOOTH; k <= SMOOTH; k++) {
      const j = i + k
      if (j >= 0 && j < logEnv.length) {
        sum += logEnv[j]
        n++
      }
    }
    envelope[i] = sum / n
  }

  const minLag = Math.max(1, Math.round((60 / MAX_BPM) / hopDuration))
  const maxLag = Math.min(envelope.length - 1, Math.round((60 / MIN_BPM) / hopDuration))
  if (maxLag <= minLag) return null

  // Raw autocorrelation over every valid lag.
  const ac = new Float64Array(maxLag + 1)
  let peakLag = minLag
  let peakAc = -Infinity
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0
    let count = 0
    for (let i = 0; i < envelope.length - lag; i++) {
      sum += envelope[i] * envelope[i + lag]
      count++
    }
    if (count === 0) continue
    const v = sum / count
    ac[lag] = v
    if (v > peakAc) {
      peakAc = v
      peakLag = lag
    }
  }
  if (!Number.isFinite(peakAc) || peakAc <= 0) return null

  // Octave resolution: real music's strongest autocorrelation sits at the true
  // beat period, but a metronome-like signal is equally periodic at 2x / 3x.
  // Among the global peak and its integer sub/over-tempo neighbours, choose
  // the strongest autocorrelation, tie-breaking toward a musical 120 BPM.
  const candidates = new Set<number>()
  for (const mult of [1, 2, 3, 0.5, 1 / 3]) {
    const l = Math.round(peakLag * mult)
    if (l >= minLag && l <= maxLag) candidates.add(l)
  }

  let bestLag = peakLag
  let bestScore = -Infinity
  for (const lag of candidates) {
    const score = ac[lag] * tempoWeight(lag, hopDuration)
    if (score > bestScore) {
      bestScore = score
      bestLag = lag
    }
  }

  // Parabolic interpolation around the chosen lag for sub-hop precision.
  const prev = bestLag > minLag ? ac[bestLag - 1] : bestScore
  const next = bestLag < maxLag ? ac[bestLag + 1] : bestScore
  let refined = bestLag
  const denom = prev - 2 * ac[bestLag] + next
  if (denom !== 0) {
    const delta = 0.5 * (prev - next) / denom
    if (Math.abs(delta) <= 1) refined = bestLag + delta
  }

  const bpm = 60 / (refined * hopDuration)
  if (!Number.isFinite(bpm)) return null
  return Math.round(Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)))
}

// Mild preference toward a "musical" tempo band. Only used as a tie-breaker
// between octave candidates of (near-)equal autocorrelation strength.
function tempoWeight(lag: number, hopDuration: number): number {
  const bpm = 60 / (lag * hopDuration)
  const g = Math.log2(bpm / TARGET_BPM) / 0.8
  return 0.5 + 0.5 * Math.exp(-0.5 * g * g)
}

// ---------------------------------------------------------------------------
// Key detection: chromagram + Krumhansl-Schmuckler (K-S) probe-tone profiles.
// ---------------------------------------------------------------------------
export interface KeyResult {
  key: string | null
}

// K-S profiles for C major / C minor (tuned to the classic probe-tone ratings).
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function pearson(a: Float64Array, b: number[]): number {
  let ma = 0
  let mb = 0
  for (let i = 0; i < a.length; i++) {
    ma += a[i]
    mb += b[i]
  }
  ma /= a.length
  mb /= b.length
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i] - ma
    const y = b[i] - mb
    num += x * y
    da += x * x
    db += y * y
  }
  if (da === 0 || db === 0) return 0
  return num / Math.sqrt(da * db)
}

// Rotate a profile so that index 0 corresponds to the given pitch-class root.
function rotate(profile: number[], root: number): number[] {
  const out = new Array<number>(12)
  for (let pc = 0; pc < 12; pc++) {
    out[pc] = profile[(pc - root + 12) % 12]
  }
  return out
}

export function detectKey(chroma: Float64Array): string | null {
  let total = 0
  for (let i = 0; i < 12; i++) total += chroma[i]
  if (total <= 0) return null

  // Normalise to a unit-ish vector so correlation is scale independent.
  const norm = new Float64Array(12)
  for (let i = 0; i < 12; i++) norm[i] = chroma[i] / total

  let best = -Infinity
  let bestRoot = 0
  let bestMode = 'major'

  // A tiny prior toward minor, since relative-major progressions otherwise
  // dominate the correlation for minor-key tracks.
  const MINOR_PRIOR = 0.035

  for (let root = 0; root < 12; root++) {
    const cMaj = pearson(norm, rotate(KS_MAJOR, root))
    const cMin = pearson(norm, rotate(KS_MINOR, root)) + MINOR_PRIOR
    if (cMaj > best) {
      best = cMaj
      bestRoot = root
      bestMode = 'major'
    }
    if (cMin > best) {
      best = cMin
      bestRoot = root
      bestMode = 'minor'
    }
  }

  if (!Number.isFinite(best) || best <= 0) return null
  return `${NOTE_NAMES[bestRoot]} ${bestMode}`
}
