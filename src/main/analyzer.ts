// Audio analysis using Essentia.js via worker thread.
// Decodes audio to mono float32 @ 44100 Hz using bundled ffmpeg.exe,
// then offloads BPM/key analysis to a worker thread so the UI never freezes.

import { spawn } from 'child_process'
import { Worker } from 'worker_threads'
import { getBinPath } from './paths'
import { join } from 'path'
import { app } from 'electron'
import type { TempoResult, KeyResult, AnalysisErrorCode } from '@shared/types'

const TARGET_RATE = 44100 // mono PCM sample rate (Hz) - required by RhythmExtractor2013
const MAX_DECODE_SECONDS = 360 // cap decoded audio at 6 minutes
const MIN_DECODE_SECONDS = 5 // minimum audio duration for reliable analysis

// Cache for decoded PCM (one entry - most recent file)
interface PcmCacheEntry {
  filePath: string
  audioData: Float32Array
  sampleRate: number
  duration: number
}

let pcmCache: PcmCacheEntry | null = null

// Worker management
let analysisWorker: Worker | null = null
let workerReady = false
const pendingRequests = new Map<number, {
  resolve: (value: any) => void
  reject: (error: Error) => void
}>()
let requestCounter = 0

function getWorkerPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'app.asar.unpacked', 'out', 'main', 'analysisWorker.js')
  }
  return join(__dirname, 'analysisWorker.js')
}

function getWorker(): Worker {
  if (analysisWorker) return analysisWorker

  // Lazy-start the worker
  const workerPath = getWorkerPath()
  analysisWorker = new Worker(workerPath)

  analysisWorker.on('message', (msg: any) => {
    if (msg.type === 'ready') {
      workerReady = true
      return
    }

    const pending = pendingRequests.get(msg.requestId)
    if (!pending) return

    if (msg.error) {
      pending.reject(new Error(msg.error))
    } else {
      pending.resolve(msg.data)
    }
    pendingRequests.delete(msg.requestId)
  })

  analysisWorker.on('error', (err) => {
    console.error('Analysis worker error:', err)
    // Reject all pending requests
    for (const [, pending] of pendingRequests) {
      pending.reject(err)
    }
    pendingRequests.clear()
    workerReady = false
  })

  analysisWorker.on('exit', (code) => {
    if (code !== 0) {
      console.error(`Analysis worker exited with code ${code}`)
    }
    analysisWorker = null
    workerReady = false
    // Reject all pending requests
    for (const [, pending] of pendingRequests) {
      pending.reject(new Error('Worker exited unexpectedly'))
    }
    pendingRequests.clear()
  })

  return analysisWorker
}

function sendToWorker<T>(type: 'analyzeTempo' | 'analyzeKey', audioData: Float32Array, sampleRate: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = getWorker()
    const requestId = ++requestCounter

    pendingRequests.set(requestId, { resolve, reject })

    // Transfer the audio buffer to avoid copying
    worker.postMessage(
      { type, audioData, sampleRate, requestId },
      [audioData.buffer as ArrayBuffer]
    )

    // Timeout after 30 seconds
    setTimeout(() => {
      if (pendingRequests.has(requestId)) {
        pendingRequests.delete(requestId)
        reject(new Error('Analysis timeout'))
      }
    }, 30000)
  })
}

export async function decodeAudioToPcm(filePath: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const ffmpeg = getBinPath('ffmpeg.exe')
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-t', String(MAX_DECODE_SECONDS),
      '-i', filePath,
      '-ac', '1',
      '-ar', String(TARGET_RATE),
      '-f', 'f32le',
      'pipe:1'
    ]

    let settled = false
    const finish = (result: Float32Array | Error) => {
      if (settled) return
      settled = true
      if (result instanceof Error) reject(result)
      else resolve(result)
    }

    let proc
    try {
      proc = spawn(ffmpeg, args, { windowsHide: true })
    } catch (err) {
      finish(new Error('Failed to spawn ffmpeg'))
      return
    }

    const chunks: Buffer[] = []
    let decodeError = false

    proc.stdout.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
    })

    proc.stderr.on('data', () => {
      decodeError = true
    })

    proc.on('error', () => {
      finish(new Error('ffmpeg process error'))
    })

    proc.on('close', (code) => {
      if (code !== 0 || decodeError) {
        finish(new Error('ffmpeg decode failed'))
        return
      }

      if (chunks.length === 0) {
        finish(new Error('No audio data decoded'))
        return
      }

      const buffer = Buffer.concat(chunks)
      const float32Array = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)

      // Check minimum duration
      const duration = float32Array.length / TARGET_RATE
      if (duration < MIN_DECODE_SECONDS) {
        finish(new Error(`Audio too short: ${duration.toFixed(1)}s (minimum ${MIN_DECODE_SECONDS}s)`))
        return
      }

      finish(float32Array)
    })
  })
}

export async function getOrDecodePcm(filePath: string): Promise<Float32Array> {
  // Check cache
  if (pcmCache && pcmCache.filePath === filePath) {
    return pcmCache.audioData
  }

  // Decode fresh
  const audioData = await decodeAudioToPcm(filePath)
  const duration = audioData.length / TARGET_RATE

  pcmCache = {
    filePath,
    audioData,
    sampleRate: TARGET_RATE,
    duration
  }

  return audioData
}

export async function analyzeTempo(filePath: string): Promise<{ ok: true; data: TempoResult } | { ok: false; code: AnalysisErrorCode }> {
  try {
    const audioData = await getOrDecodePcm(filePath)
    // Use a copy for the worker since we transfer the buffer
    const audioCopy = new Float32Array(audioData)
    const result = await sendToWorker<TempoResult>('analyzeTempo', audioCopy, TARGET_RATE)
    return { ok: true, data: result }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Tempo analysis failed:', message)

    let code: AnalysisErrorCode = 'UNKNOWN'
    if (message.includes('ffmpeg') || message.includes('decode')) code = 'DECODE_FAILED'
    else if (message.includes('short') || message.includes('duration')) code = 'AUDIO_TOO_SHORT'
    else if (message.includes('not found') || message.includes('ENOENT')) code = 'FILE_NOT_FOUND'

    return { ok: false, code }
  }
}

export async function analyzeKey(filePath: string): Promise<{ ok: true; data: KeyResult } | { ok: false; code: AnalysisErrorCode }> {
  try {
    const audioData = await getOrDecodePcm(filePath)
    // Use a copy for the worker since we transfer the buffer
    const audioCopy = new Float32Array(audioData)
    const result = await sendToWorker<KeyResult>('analyzeKey', audioCopy, TARGET_RATE)
    return { ok: true, data: result }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Key analysis failed:', message)

    let code: AnalysisErrorCode = 'UNKNOWN'
    if (message.includes('ffmpeg') || message.includes('decode')) code = 'DECODE_FAILED'
    else if (message.includes('short') || message.includes('duration')) code = 'AUDIO_TOO_SHORT'
    else if (message.includes('not found') || message.includes('ENOENT')) code = 'FILE_NOT_FOUND'

    return { ok: false, code }
  }
}

// Clear cache (e.g., on app quit or when needed)
export function clearPcmCache(): void {
  pcmCache = null
}