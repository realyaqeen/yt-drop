// Analyzes a downloaded audio/video file for tempo (BPM) and musical key.
// Uses the already-bundled ffmpeg.exe to decode audio to raw mono PCM at a
// fixed sample rate, then runs pure DSP (see dsp.ts). No new dependencies.
import { spawn } from 'child_process'
import { getBinPath } from './paths'
import { FFT, detectTempo, detectKey, AnalysisResult } from './dsp'

const TARGET_RATE = 22050 // mono PCM sample rate (Hz)
const FFT_SIZE = 2048
const HOP_SIZE = 1024 // 50% overlap
const HOP_DURATION = HOP_SIZE / TARGET_RATE // seconds per onset frame
const MAX_FRAMES = 12000 // cap ~5.5 minutes so very long files stay bounded
const MIN_RMS = 0.001 // ignore near-silent frames for key chroma
const MAX_DECODE_SECONDS = 300 // hard cap on decoded audio

export function analyzeAudio(filePath: string): Promise<AnalysisResult> {
  return new Promise((resolve) => {
    const ffmpeg = getBinPath('ffmpeg.exe')
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-t', String(MAX_DECODE_SECONDS),
      '-i', filePath,
      '-ac', '1',
      '-ar', String(TARGET_RATE),
      '-f', 's16le',
      '-acodec', 'pcm_s16le',
      'pipe:1'
    ]

    let settled = false
    const finish = (result: AnalysisResult): void => {
      if (settled) return
      settled = true
      resolve(result)
    }

    let proc
    try {
      proc = spawn(ffmpeg, args, { windowsHide: true })
    } catch {
      finish({ bpm: null, key: null })
      return
    }

    // Grow a flat mono sample buffer.
    const capacity = TARGET_RATE * MAX_DECODE_SECONDS
    let samples = new Float64Array(capacity)
    let count = 0
    let leftover = Buffer.alloc(0)
    let decodeError = false

    const pushSample = (s: number): void => {
      if (count >= samples.length) {
        const next = new Float64Array(samples.length * 2)
        next.set(samples)
        samples = next
      }
      samples[count++] = s
    }

    proc.stdout.on('data', (chunk: Buffer) => {
      const buf = Buffer.concat([leftover, chunk])
      const bytesPerSample = 2
      const usable = buf.length - (buf.length % bytesPerSample)
      for (let i = 0; i + bytesPerSample <= usable; i += bytesPerSample) {
        pushSample(buf.readInt16LE(i) / 32768)
      }
      leftover = Buffer.from(buf.subarray(usable))
    })

    proc.stderr.on('data', () => {
      decodeError = true
    })

    proc.on('error', () => {
      finish({ bpm: null, key: null })
    })

    proc.on('close', () => {
      if (settled) return
      if (decodeError || count < TARGET_RATE * 3) {
        // Too short or undecodable — cannot estimate tempo reliably.
        finish({ bpm: null, key: null })
        return
      }

      try {
        const mono = samples.subarray(0, count)
        finish(analyzePcm(mono))
      } catch {
        finish({ bpm: null, key: null })
      }
    })
  })
}

// Runs the DSP over the decoded mono samples.
export function analyzePcm(mono: Float64Array): AnalysisResult {
  // --- Spectral flux onset envelope (tempo) -------------------------------
  const fft = new FFT(FFT_SIZE)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)
  let prevMag: Float64Array | null = null
  const onset: number[] = []
  const chromaAcc = new Float64Array(12)

  let readPos = 0
  let frameCount = 0
  const maxRead = Math.min(mono.length, MAX_FRAMES * HOP_SIZE)

  while (readPos + FFT_SIZE <= maxRead) {
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < FFT_SIZE; i++) re[i] = mono[readPos + i]

    // Apply a Hann window for spectral leakage suppression.
    for (let i = 0; i < FFT_SIZE; i++) {
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)))
      re[i] *= w
    }

    fft.transform(re, im)

    // Magnitude spectrum (bins 0..FFT_SIZE/2).
    const half = FFT_SIZE / 2
    const mag = new Float64Array(half)
    for (let b = 0; b < half; b++) {
      mag[b] = Math.sqrt(re[b] * re[b] + im[b] * im[b])
    }

    // Onset strength = positive spectral flux.
    if (prevMag) {
      let flux = 0
      for (let b = 0; b < half; b++) {
        const d = mag[b] - prevMag[b]
        if (d > 0) flux += d
      }
      onset.push(flux)
    }
    prevMag = mag

    // Accumulate a loudness-weighted chromagram (pitch classes 0..11).
    let frameRms = 0
    for (let i = 0; i < FFT_SIZE; i++) frameRms += re[i] * re[i]
    frameRms = Math.sqrt(frameRms / FFT_SIZE)
    if (frameRms > MIN_RMS) {
      for (let b = 1; b < half; b++) {
        const freq = (b / FFT_SIZE) * TARGET_RATE
        if (freq < 60 || freq > 2000) continue // limit to the musical range
        const midi = Math.round(69 + 12 * Math.log2(freq / 440))
        const pc = ((midi % 12) + 12) % 12
        chromaAcc[pc] += mag[b]
      }
    }

    readPos += HOP_SIZE
    frameCount++
    if (frameCount >= MAX_FRAMES) break
  }

  const onsetArr = Float64Array.from(onset)
  const bpm = detectTempo(onsetArr, HOP_DURATION)
  const key = detectKey(chromaAcc)

  return { bpm, key }
}
