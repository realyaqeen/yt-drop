#!/usr/bin/env node
// Generate synthetic audio fixtures for analysis accuracy testing.
// Creates drum click tracks at known BPMs and harmonic progressions in known keys.

import { spawn } from 'child_process'
import { join } from 'path'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = join(fileURLToPath(import.meta.url), '..')
const FIXTURE_DIR = join(__dirname, '..', 'test-fixtures')
const FFMPEG = join(__dirname, '..', 'resources', 'bin', 'ffmpeg.exe')

const FIXTURES = [
  // Drum-like click tracks (known BPM)
  { name: 'click-85bpm', type: 'drum', bpm: 85, duration: 40 },
  { name: 'click-100bpm', type: 'drum', bpm: 100, duration: 40 },
  { name: 'click-120bpm', type: 'drum', bpm: 120, duration: 40 },
  { name: 'click-140bpm', type: 'drum', bpm: 140, duration: 40 },
  { name: 'click-150bpm', type: 'drum', bpm: 150, duration: 40 },
  { name: 'click-174bpm', type: 'drum', bpm: 174, duration: 40 },

  // Harmonic progressions (known keys)
  { name: 'prog-c-major', type: 'harmonic', key: 'C major', chords: ['C', 'F', 'G', 'C'], duration: 40 },
  { name: 'prog-a-minor', type: 'harmonic', key: 'A minor', chords: ['Am', 'Dm', 'E', 'Am'], duration: 40 },
  { name: 'prog-fsharp-minor', type: 'harmonic', key: 'F# minor', chords: ['F#m', 'Bm', 'C#', 'F#m'], duration: 40 },
  { name: 'prog-eb-major', type: 'harmonic', key: 'Eb major', chords: ['Eb', 'Ab', 'Bb', 'Eb'], duration: 40 },
  { name: 'prog-g-minor', type: 'harmonic', key: 'G minor', chords: ['Gm', 'Cm', 'D', 'Gm'], duration: 40 },
  { name: 'prog-e-minor', type: 'harmonic', key: 'E minor', chords: ['Em', 'Am', 'B', 'Em'], duration: 40 },

  // Detuned A minor at A=432Hz
  { name: 'prog-a-minor-432hz', type: 'harmonic', key: 'A minor', chords: ['Am', 'Dm', 'E', 'Am'], duration: 40, detune: 432 }
]

const NOTE_FREQS = {
  'C': 261.63, 'C#': 277.18, 'Db': 277.18, 'D': 293.66, 'D#': 311.13, 'Eb': 311.13,
  'E': 329.63, 'F': 349.23, 'F#': 369.99, 'Gb': 369.99, 'G': 392.00, 'G#': 415.30, 'Ab': 415.30,
  'A': 440.00, 'A#': 466.16, 'Bb': 466.16, 'B': 493.88,
  'C2': 65.41, 'D2': 73.42, 'E2': 82.41, 'F2': 87.31, 'G2': 98.00, 'A2': 110.00, 'B2': 123.47,
  'C3': 130.81, 'D3': 146.83, 'E3': 164.81, 'F3': 174.61, 'G3': 196.00, 'A3': 220.00, 'B3': 246.94,
  'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23, 'G4': 392.00, 'A4': 440.00, 'B4': 493.88,
  'C5': 523.25, 'D5': 587.33, 'E5': 659.25, 'F5': 698.46, 'G5': 783.99, 'A5': 880.00, 'B5': 987.77
}

function getNoteFreq(note, referenceA = 440) {
  const baseFreq = NOTE_FREQS[note] || NOTE_FREQS['A4']
  return baseFreq * (referenceA / 440)
}

function chordNotes(chord) {
  const rootMatch = chord.match(/^([A-G][#b]?)(m?)/)
  if (!rootMatch) return []
  const root = rootMatch[1]
  const isMinor = rootMatch[2] === 'm'

  const intervals = isMinor ? [0, 3, 7] : [0, 4, 7]
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const rootIdx = notes.indexOf(root)
  if (rootIdx < 0) return []

  return intervals.map(i => notes[(rootIdx + i) % 12])
}

// Generate raw PCM file using Node.js, then encode with ffmpeg
function generatePcmDrums(bpm, duration, sampleRate = 44100) {
  const beatSec = 60 / bpm
  const eighthSec = beatSec / 2
  const totalSamples = Math.floor(duration * sampleRate)
  const buffer = new Float32Array(totalSamples)

  const totalBeats = Math.floor(duration / beatSec)
  const totalEighths = Math.floor(duration / eighthSec)

  // Kick drum: low sine burst at 55 Hz with exponential decay
  for (let i = 0; i < totalBeats; i++) {
    const startSample = Math.floor(i * beatSec * sampleRate)
    const kickDuration = Math.floor(0.1 * sampleRate) // 100ms
    for (let s = 0; s < kickDuration && startSample + s < totalSamples; s++) {
      const t = s / sampleRate
      const freq = 55
      const env = Math.exp(-30 * t) // fast decay
      buffer[startSample + s] += Math.sin(2 * Math.PI * freq * t) * env * 0.5
    }
  }

  // Hihat: filtered noise on 8ths (simulate with high-frequency sine + noise-like)
  for (let i = 0; i < totalEighths; i++) {
    const startSample = Math.floor(i * eighthSec * sampleRate)
    const hatDuration = Math.floor(0.05 * sampleRate) // 50ms
    for (let s = 0; s < hatDuration && startSample + s < totalSamples; s++) {
      const t = s / sampleRate
      // Use high frequency sine with fast decay to simulate hihat
      const env = Math.exp(-40 * t)
      buffer[startSample + s] += Math.sin(2 * Math.PI * 12000 * t) * env * 0.05
    }
  }

  // Snare on beats 2 and 4
  for (let i = 1; i < totalBeats; i += 2) {
    const startSample = Math.floor(i * beatSec * sampleRate)
    const snareDuration = Math.floor(0.15 * sampleRate) // 150ms
    for (let s = 0; s < snareDuration && startSample + s < totalSamples; s++) {
      const t = s / sampleRate
      // Simulate snare with mid-frequency noise-like tone
      const env = Math.exp(-20 * t)
      buffer[startSample + s] += Math.sin(2 * Math.PI * 200 * t) * env * 0.2
    }
  }

  // Normalize
  let max = 0
  for (let i = 0; i < buffer.length; i++) {
    if (Math.abs(buffer[i]) > max) max = Math.abs(buffer[i])
  }
  if (max > 0) {
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = buffer[i] / max * 0.8
    }
  }

  return buffer
}

function generatePcmHarmonic(chords, chordDuration, referenceA = 440, sampleRate = 44100) {
  const totalDuration = chords.length * chordDuration
  const totalSamples = Math.floor(totalDuration * sampleRate)
  const buffer = new Float32Array(totalSamples)

  chords.forEach((chord, idx) => {
    const startSample = Math.floor(idx * chordDuration * sampleRate)
    const chordSamples = Math.floor(chordDuration * sampleRate)
    const notes = chordNotes(chord)
    const bassNote = notes[0] + '2'

    notes.forEach((note) => {
      const freq = getNoteFreq(note, referenceA)
      // Add harmonics
      const harmonics = [1, 2, 3, 4, 5].map(h => freq * h)
      const amplitudes = [1.0, 0.5, 0.25, 0.125, 0.0625]

      harmonics.forEach((hFreq, hIdx) => {
        for (let s = 0; s < chordSamples && startSample + s < totalSamples; s++) {
          const t = s / sampleRate
          const env = Math.exp(-3 * t) // decay over chord duration
          buffer[startSample + s] += Math.sin(2 * Math.PI * hFreq * t) * env * amplitudes[hIdx] * 0.15
        }
      })
    })

    // Bass note
    const bassFreq = getNoteFreq(bassNote, referenceA)
    for (let s = 0; s < chordSamples && startSample + s < totalSamples; s++) {
      const t = s / sampleRate
      const env = Math.exp(-2 * t)
      buffer[startSample + s] += Math.sin(2 * Math.PI * bassFreq * t) * env * 0.3
    }

    // Kick drum on downbeat of each chord
    const kickDuration = Math.floor(0.1 * sampleRate)
    for (let s = 0; s < kickDuration && startSample + s < totalSamples; s++) {
      const t = s / sampleRate
      const env = Math.exp(-30 * t)
      buffer[startSample + s] += Math.sin(2 * Math.PI * 55 * t) * env * 0.3
    }
  })

  // Normalize
  let max = 0
  for (let i = 0; i < buffer.length; i++) {
    if (Math.abs(buffer[i]) > max) max = Math.abs(buffer[i])
  }
  if (max > 0) {
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = buffer[i] / max * 0.8
    }
  }

  return buffer
}

function writePcmToFile(buffer, filePath) {
  // Write as raw f32le
  const int16Buffer = Buffer.alloc(buffer.length * 2)
  for (let i = 0; i < buffer.length; i++) {
    const val = Math.max(-1, Math.min(1, buffer[i]))
    int16Buffer.writeInt16LE(Math.round(val * 32767), i * 2)
  }
  writeFileSync(filePath, int16Buffer)
}

async function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, args, { windowsHide: true })
    let stderr = ''

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })

    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg exited with ${code}: ${stderr}`))
    })

    proc.on('error', reject)
  })
}

async function generateFixtures() {
  if (!existsSync(FFMPEG)) {
    console.error(`ffmpeg.exe not found at ${FFMPEG}`)
    console.error('Please download ffmpeg.exe to resources/bin/')
    process.exit(1)
  }

  if (!existsSync(FIXTURE_DIR)) {
    mkdirSync(FIXTURE_DIR, { recursive: true })
  }

  console.log(`Generating ${FIXTURES.length} test fixtures in ${FIXTURE_DIR}...`)

  for (const fixture of FIXTURES) {
    const outputPath = join(FIXTURE_DIR, `${fixture.name}.mp3`)
    const pcmPath = join(FIXTURE_DIR, `${fixture.name}.pcm`)
    console.log(`\nGenerating ${fixture.name}...`)

    try {
      let pcmBuffer

      if (fixture.type === 'drum') {
        pcmBuffer = generatePcmDrums(fixture.bpm, fixture.duration)
      } else if (fixture.type === 'harmonic') {
        const chordDuration = fixture.duration / fixture.chords.length
        const referenceA = fixture.detune || 440
        pcmBuffer = generatePcmHarmonic(fixture.chords, chordDuration, referenceA)
      }

      // Write raw PCM
      writePcmToFile(pcmBuffer, pcmPath)

      // Encode to MP3
      const args = [
        '-hide_banner', '-loglevel', 'error',
        '-f', 's16le', '-ar', '44100', '-ac', '1',
        '-i', pcmPath,
        '-c:a', 'libmp3lame', '-b:a', '192k',
        '-y', outputPath
      ]

      await runFfmpeg(args)

      // Clean up PCM
      try { require('fs').unlinkSync(pcmPath) } catch {}

      console.log(`  ✓ ${fixture.name}.mp3 created`)
    } catch (err) {
      console.error(`  ✗ Failed: ${err}`)
    }
  }

  // Write manifest
  const manifest = FIXTURES.map(f => ({
    file: `${f.name}.mp3`,
    expectedBpm: f.type === 'drum' ? f.bpm : undefined,
    expectedKey: f.type === 'harmonic' ? f.key : undefined,
    detune: f.detune
  }))
  writeFileSync(join(FIXTURE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))
  console.log('\n✓ All fixtures generated. Manifest written.')
}

generateFixtures().catch(err => {
  console.error('Fatal error:', err)
  process.exit(1)
})