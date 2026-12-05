#!/usr/bin/env node
// Run analysis accuracy tests on synthetic fixtures and real audio files.

import { spawn } from 'child_process'
import { join } from 'path'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = join(fileURLToPath(import.meta.url), '..')
const FIXTURE_DIR = join(__dirname, '..', 'test-fixtures')
const FFMPEG = join(__dirname, '..', 'resources', 'bin', 'ffmpeg.exe')

// Import the essentia.js analysis functions - use dynamic import
const esPkg = await import('essentia.js')
// In UMD build, EssentiaWASM is already the module object
const wasmModule = esPkg.EssentiaWASM
const essentia = new esPkg.Essentia(wasmModule)

const SAMPLE_RATE = 44100
const MAX_DECODE_SECONDS = 360

function camelotFromKey(key, scale) {
  const majorKeys = ['Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B']
  const minorKeys = ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#']

  const normalizeKey = (k, s) => {
    if (s === 'major') {
      const map = { 'F#': 'Gb', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb' }
      return map[k] || k
    }
    const map = { 'Gb': 'F#', 'Db': 'C#', 'Ab': 'G#', 'Eb': 'D#', 'Bb': 'A#' }
    return map[k] || k
  }

  const normKey = normalizeKey(key, scale)

  if (scale === 'major') {
    const idx = majorKeys.indexOf(normKey)
    if (idx >= 0) return `${idx + 1}B`
  } else {
    const idx = minorKeys.indexOf(normKey)
    if (idx >= 0) return `${idx + 1}A`
  }
  return '1A'
}

function relativeKey(key, scale) {
  const relatives = {
    'C': { major: 'C major', minor: 'A minor' },
    'Db': { major: 'Db major', minor: 'Bb minor' },
    'D': { major: 'D major', minor: 'B minor' },
    'Eb': { major: 'Eb major', minor: 'C minor' },
    'E': { major: 'E major', minor: 'C# minor' },
    'F': { major: 'F major', minor: 'D minor' },
    'Gb': { major: 'Gb major', minor: 'Eb minor' },
    'G': { major: 'G major', minor: 'E minor' },
    'Ab': { major: 'Ab major', minor: 'F minor' },
    'A': { major: 'A major', minor: 'F# minor' },
    'Bb': { major: 'Bb major', minor: 'G minor' },
    'B': { major: 'B major', minor: 'G# minor' }
  }

  const flatToSharp = { 'Gb': 'F#', 'Db': 'C#', 'Ab': 'G#', 'Eb': 'D#', 'Bb': 'A#',
    'F#': 'F#', 'C#': 'C#', 'G#': 'G#', 'D#': 'D#', 'A#': 'A#' }
  const sharpToFlat = { 'F#': 'Gb', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb',
    'Gb': 'Gb', 'Db': 'Db', 'Ab': 'Ab', 'Eb': 'Eb', 'Bb': 'Bb' }

  let entry = relatives[key]
  if (!entry) {
    const normKey = flatToSharp[key] || sharpToFlat[key] || key
    entry = relatives[normKey]
  }
  if (!entry) return ''

  return scale === 'major' ? entry.minor : entry.major
}

async function decodeAudioToPcm(filePath) {
  return new Promise((resolve, reject) => {
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-t', String(MAX_DECODE_SECONDS),
      '-i', filePath,
      '-ac', '1', '-ar', String(SAMPLE_RATE),
      '-f', 'f32le', 'pipe:1'
    ]

    let chunks = []
    let decodeError = false

    const proc = spawn(FFMPEG, args, { windowsHide: true })

    proc.stdout.on('data', (chunk) => {
      chunks.push(chunk)
    })

    proc.stderr.on('data', () => {
      decodeError = true
    })

    proc.on('close', (code) => {
      if (code !== 0 || decodeError) {
        reject(new Error('ffmpeg decode failed'))
        return
      }
      if (chunks.length === 0) {
        reject(new Error('No audio data'))
        return
      }
      const buffer = Buffer.concat(chunks)
      const float32Array = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)
      resolve(float32Array)
    })

    proc.on('error', reject)
  })
}

async function analyzeTempo(audioData) {
  const signalVec = essentia.arrayToVector(audioData)

  try {
    const rhythmResult = essentia.RhythmExtractor2013(signalVec, 210, 'multifeature', 50)
    const percivalResult = essentia.PercivalBpmEstimator(signalVec, 1024, 2048, 128, 128, 210, 50, SAMPLE_RATE)

    const bpm = rhythmResult.bpm
    const confidence = rhythmResult.confidence
    const bpmIntervals = rhythmResult.bpmIntervals

    let refinedBpm = bpm
    if (bpmIntervals && bpmIntervals.length > 0) {
      const intervals = essentia.vectorToArray(bpmIntervals)
      const sorted = intervals.slice().sort((a, b) => a - b)
      const medianInterval = sorted[Math.floor(sorted.length / 2)]
      const medianBpm = 60 / medianInterval
      if (Math.abs(medianBpm - bpm) <= 1.5) {
        refinedBpm = medianBpm
      }
    }

    let finalBpm = refinedBpm
    const percivalBpm = percivalResult.bpm
    const ratio = percivalBpm / refinedBpm
    let octaveAmbiguous = false

    if (Math.abs(ratio - 2) < 0.1 || Math.abs(ratio - 0.5) < 0.1) {
      octaveAmbiguous = true
      const candidates = [refinedBpm, refinedBpm * 2, refinedBpm / 2].filter(b => b >= 70 && b <= 200)
      if (candidates.length > 0) {
        finalBpm = candidates.reduce((a, b) =>
          Math.abs(a - percivalBpm) < Math.abs(b - percivalBpm) ? a : b
        )
      }
    }

    // Modern music bias: trap/drill true BPM is typically 130-175
    // ONLY apply when there's already octave ambiguity from Percival disagreement
    // If result is below 100 and doubling lands in 130-200, prefer the double
    if (octaveAmbiguous && finalBpm < 100 && finalBpm * 2 >= 130 && finalBpm * 2 <= 200 && confidence >= 1.0) {
      finalBpm = finalBpm * 2
    }

    let displayBpm
    const decimal = finalBpm - Math.floor(finalBpm)
    if (Math.abs(decimal - 0.5) <= 0.15) {
      displayBpm = Math.round(finalBpm * 10) / 10
    } else {
      displayBpm = Math.round(finalBpm)
    }

    const alternatives = [displayBpm / 2, displayBpm * 2]
      .filter(b => b >= 50 && b <= 220)
      .map(b => Math.round(b))

    let confLevel = 'low'
    if (confidence >= 3.5) confLevel = 'high'
    else if (confidence >= 1.5) confLevel = 'medium'

    signalVec.delete()
    if (rhythmResult.ticks) rhythmResult.ticks.delete()
    if (rhythmResult.estimates) rhythmResult.estimates.delete()
    if (rhythmResult.bpmIntervals) rhythmResult.bpmIntervals.delete()

    return { bpm: displayBpm, alternatives, confidence: confLevel }
  } catch (error) {
    signalVec.delete()
    throw error
  }
}

async function analyzeKey(audioData) {
  const signalVec = essentia.arrayToVector(audioData)

  try {
    let tuningFrequency = 440
    try {
      const tuningResult = essentia.TuningFrequencyExtractor(signalVec, 4096, 4096)
      if (tuningResult && tuningResult.tuningFrequency) {
        // tuningFrequency is a VectorFloat, extract the average value
        const freqArray = essentia.vectorToArray(tuningResult.tuningFrequency)
        tuningFrequency = freqArray.reduce((a, b) => a + b, 0) / freqArray.length
      }
    } catch {
      // ignore
    }

    const profiles = [
      { name: 'edma', weight: 2 },
      { name: 'bgate', weight: 2 },
      { name: 'temperley', weight: 1 },
      { name: 'krumhansl', weight: 1 },
      { name: 'shaath', weight: 1 }
    ]

    const votes = {}

    for (const profile of profiles) {
      try {
        const result = essentia.KeyExtractor(
          signalVec,
          true, 4096, 4096, 36, 3500, 60, 25, 0.2,
          profile.name, SAMPLE_RATE, 0.0001, tuningFrequency, 'cosine', 'hann'
        )

        if (result && result.key && result.scale && result.strength !== undefined) {
          const voteKey = `${result.key} ${result.scale}`
          const weightedStrength = result.strength * profile.weight

          if (!votes[voteKey]) {
            votes[voteKey] = { key: result.key, scale: result.scale, strength: weightedStrength, weight: 0 }
          }
          votes[voteKey].weight += profile.weight
          votes[voteKey].strength = Math.max(votes[voteKey].strength, weightedStrength)
        }
      } catch (err) {
        console.error(`KeyExtractor failed for profile ${profile.name}:`, err)
      }
    }

    // Winner = highest weighted votes, break ties by strength
    let winner = null
    let highestScore = -1

    for (const candidate of Object.values(votes)) {
      // Combined score: votes weighted heavily, strength as tiebreaker
      const score = candidate.weight * 10 + candidate.strength
      if (score > highestScore) {
        highestScore = score
        winner = { key: candidate.key, scale: candidate.scale, strength: candidate.strength }
      }
    }

    // Count how many profiles agree with winner (for confidence)
    let agreeingProfiles = 0
    for (const vote of Object.values(votes)) {
      if (vote.key === winner?.key && vote.scale === winner?.scale) {
        agreeingProfiles++
      }
    }

    if (!winner) {
      signalVec.delete()
      throw new Error('No key detected')
    }

    let confLevel = 'low'
    if (agreeingProfiles === profiles.length) confLevel = 'high'
    else if (agreeingProfiles >= 3) confLevel = 'medium'

    const displayKey = winner.key
      .replace('A#', 'Bb')
      .replace('D#', 'Eb')
      .replace('G#', 'Ab')
      .replace('C#', 'Db')

    const label = `${displayKey} ${winner.scale}`
    const camelot = camelotFromKey(displayKey, winner.scale)
    const relative = relativeKey(displayKey, winner.scale)

    signalVec.delete()

    return {
      key: displayKey,
      scale: winner.scale,
      label,
      camelot,
      relative,
      confidence: confLevel,
      strength: winner.strength
    }
  } catch (error) {
    signalVec.delete()
    throw error
  }
}

async function testSyntheticFixtures() {
  console.log('\n=== SYNTHETIC FIXTURE TESTS ===\n')

  const manifestPath = join(FIXTURE_DIR, 'manifest.json')
  if (!existsSync(manifestPath)) {
    console.error('Manifest not found. Run make-fixtures.mjs first.')
    return []
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const results = []

  for (const fixture of manifest) {
    const filePath = join(FIXTURE_DIR, fixture.file)
    if (!existsSync(filePath)) {
      console.log(`${fixture.file}: SKIP (missing)`)
      continue
    }

    console.log(`Testing ${fixture.file}...`)

    try {
      const startTime = Date.now()
      const audioData = await decodeAudioToPcm(filePath)
      const decodeTime = Date.now() - startTime

      const result = { file: fixture.file, decodeTimeMs: decodeTime }

      if (fixture.expectedBpm) {
        const tempoStart = Date.now()
        const tempo = await analyzeTempo(audioData)
        const tempoTime = Date.now() - tempoStart

        const expected = fixture.expectedBpm
        const got = tempo.bpm
        const pass = Math.abs(got - expected) <= 1

        result.tempo = {
          expected,
          got,
          alternatives: tempo.alternatives,
          confidence: tempo.confidence,
          timeMs: tempoTime,
          pass
        }
        console.log(`  Tempo: expected ${expected}, got ${got} ${pass ? '✓' : '✗'} (conf: ${tempo.confidence}, alts: ${tempo.alternatives.join(', ')})`)
      }

      if (fixture.expectedKey) {
        const keyStart = Date.now()
        const key = await analyzeKey(audioData)
        const keyTime = Date.now() - keyStart

        const expected = fixture.expectedKey
        const got = key.label
        const pass = got === expected

        result.key = {
          expected,
          got,
          camelot: key.camelot,
          relative: key.relative,
          confidence: key.confidence,
          strength: key.strength,
          timeMs: keyTime,
          pass
        }
        console.log(`  Key: expected "${expected}", got "${got}" ${pass ? '✓' : '✗'} (camelot: ${key.camelot}, conf: ${key.confidence})`)
      }

      results.push(result)
    } catch (err) {
      console.error(`  ERROR: ${err}`)
      results.push({ file: fixture.file, error: String(err) })
    }
  }

  return results
}

async function testRealFiles() {
  console.log('\n=== REAL AUDIO FILE TESTS ===\n')

  const outputDir = join(process.env.USERPROFILE || '', 'Downloads', 'YT DROP')
  if (!existsSync(outputDir)) {
    console.log(`Output directory not found: ${outputDir}`)
    return []
  }

  const fs = await import('fs/promises')
  const entries = await fs.readdir(outputDir)
  const audioFiles = entries
    .filter(f => /\.(mp3|wav|mp4|m4a|flac|ogg)$/i.test(f))
    .slice(0, 8)

  if (audioFiles.length === 0) {
    console.log('No audio files found in output directory.')
    return []
  }

  const results = []

  for (const file of audioFiles) {
    const filePath = join(outputDir, file)
    console.log(`Testing ${file}...`)

    try {
      const startTime = Date.now()
      const audioData = await decodeAudioToPcm(filePath)
      const decodeTime = Date.now() - startTime

      const tempoStart = Date.now()
      const tempo = await analyzeTempo(audioData)
      const tempoTime = Date.now() - tempoStart

      const keyStart = Date.now()
      const key = await analyzeKey(audioData)
      const keyTime = Date.now() - keyStart

      // Try to parse BPM/key from filename
      const bpmMatch = file.match(/(\d{2,3})\s*BPM/i)
      const keyMatch = file.match(/\b([A-G][#b]?)\s*(major|minor|min|maj)\b/i)

      const result = {
        file,
        tempo: { bpm: tempo.bpm, alternatives: tempo.alternatives, confidence: tempo.confidence, timeMs: tempoTime },
        key: { label: key.label, camelot: key.camelot, relative: key.relative, confidence: key.confidence, strength: key.strength, timeMs: keyTime },
        decodeTimeMs: decodeTime,
        totalTimeMs: Date.now() - startTime
      }

      if (bpmMatch) {
        result.filenameBpm = parseInt(bpmMatch[1])
        result.bpmMatch = Math.abs(tempo.bpm - result.filenameBpm) <= 2
      }
      if (keyMatch) {
        const fnKey = `${keyMatch[1]} ${keyMatch[2].startsWith('mi') ? 'minor' : 'major'}`
        result.filenameKey = fnKey
        result.keyMatch = key.label === fnKey
      }

      console.log(`  Tempo: ${tempo.bpm} BPM (alts: ${tempo.alternatives.join(', ')}, conf: ${tempo.confidence}) ${tempoTime}ms`)
      console.log(`  Key: ${key.label} (${key.camelot}, rel: ${key.relative}, conf: ${key.confidence}) ${keyTime}ms`)
      if (result.filenameBpm) console.log(`  Filename BPM: ${result.filenameBpm} ${result.bpmMatch ? '✓' : '✗'}`)
      if (result.filenameKey) console.log(`  Filename Key: ${result.filenameKey} ${result.keyMatch ? '✓' : '✗'}`)

      results.push(result)
    } catch (err) {
      console.error(`  ERROR: ${err}`)
      results.push({ file, error: String(err) })
    }
  }

  return results
}

async function main() {
  console.log('╔══════════════════════════════════════════╗')
  console.log('║     YT DROP Analysis Accuracy Tests     ║')
  console.log('╚══════════════════════════════════════════╝')

  const synthResults = await testSyntheticFixtures()
  const realResults = await testRealFiles()

  // Summary
  console.log('\n=== SUMMARY ===\n')

  const synthTempoTests = synthResults.filter(r => r.tempo)
  const synthKeyTests = synthResults.filter(r => r.key)
  const synthTempoPassed = synthTempoTests.filter(r => r.tempo?.pass).length
  const synthKeyPassed = synthKeyTests.filter(r => r.key?.pass).length

  console.log(`Synthetic Fixtures:`)
  console.log(`  Tempo: ${synthTempoPassed}/${synthTempoTests.length} passed`)
  console.log(`  Key:   ${synthKeyPassed}/${synthKeyTests.length} passed`)

  const realTempoMatch = realResults.filter(r => r.bpmMatch).length
  const realKeyMatch = realResults.filter(r => r.keyMatch).length
  const realWithBpm = realResults.filter(r => r.filenameBpm).length
  const realWithKey = realResults.filter(r => r.filenameKey).length

  console.log(`Real Files (${realResults.length} tested):`)
  console.log(`  BPM matches filename: ${realTempoMatch}/${realWithBpm}`)
  console.log(`  Key matches filename: ${realKeyMatch}/${realWithKey}`)

  const avgTempoTime = realResults.reduce((a, r) => a + (r.tempo?.timeMs || 0), 0) / realResults.length || 0
  const avgKeyTime = realResults.reduce((a, r) => a + (r.key?.timeMs || 0), 0) / realResults.length || 0
  console.log(`  Avg tempo analysis: ${avgTempoTime.toFixed(0)}ms`)
  console.log(`  Avg key analysis: ${avgKeyTime.toFixed(0)}ms`)

  // Write detailed results
  const report = {
    timestamp: new Date().toISOString(),
    synthetic: synthResults,
    real: realResults
  }
  writeFileSync(join(FIXTURE_DIR, 'test-report.json'), JSON.stringify(report, null, 2))
  console.log('\nDetailed report written to test-fixtures/test-report.json')

  // Exit code based on synthetic tests
  const allPassed = synthTempoPassed === synthTempoTests.length && synthKeyPassed === synthKeyTests.length
  if (!allPassed) {
    console.log('\n❌ Some synthetic tests FAILED')
    process.exit(1)
  } else {
    console.log('\n✅ All synthetic tests PASSED')
    process.exit(0)
  }
}

main().catch(err => {
  console.error('Fatal error:', err)
  process.exit(1)
})