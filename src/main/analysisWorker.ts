import { parentPort, workerData } from 'worker_threads'

// Import essentia.js - will be resolved at runtime
const esPkg = require('essentia.js')

interface WorkerMessage {
  type: 'analyzeTempo' | 'analyzeKey'
  audioData: Float32Array
  sampleRate: number
  requestId: number
}

interface TempoResponse {
  type: 'tempoResult'
  requestId: number
  data: {
    bpm: number
    alternatives: number[]
    confidence: 'low' | 'medium' | 'high'
  } | null
  error?: string
}

interface KeyResponse {
  type: 'keyResult'
  requestId: number
  data: {
    key: string
    scale: 'major' | 'minor'
    label: string
    camelot: string
    relative: string
    confidence: 'low' | 'medium' | 'high'
    strength: number
  } | null
  error?: string
}

let essentia: any = null
let EssentiaWASM: any = null

async function initEssentia() {
  if (essentia) return essentia

  // In the UMD build, EssentiaWASM is already the module object, not a function
  EssentiaWASM = esPkg.EssentiaWASM
  essentia = new esPkg.Essentia(EssentiaWASM)
  return essentia
}

function camelotFromKey(key: string, scale: 'major' | 'minor'): string {
  // Camelot wheel mapping (circle of fifths)
  // Major keys (B): 1B=Gb, 2B=Db, 3B=Ab, 4B=Eb, 5B=Bb, 6B=F, 7B=C, 8B=G, 9B=D, 10B=A, 11B=E, 12B=B
  // Minor keys (A): 1A=Ebm, 2A=Bbm, 3A=Fm, 4A=Cm, 5A=Gm, 6A=Dm, 7A=Am, 8A=Em, 9A=Bm, 10A=F#m, 11A=C#m, 12A=G#m

  const majorKeys = ['Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B']
  const minorKeys = ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#']

  // Normalize key name (handle enharmonic equivalents - prefer flats for major, sharps for minor where common)
  const normalizeKey = (k: string, scale: 'major' | 'minor') => {
    // For major keys, prefer flat notation
    if (scale === 'major') {
      const map: Record<string, string> = {
        'F#': 'Gb', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb'
      }
      return map[k] || k
    }
    // For minor keys, prefer sharp notation for F#, C#, G# (common in minor)
    const map: Record<string, string> = {
      'Gb': 'F#', 'Db': 'C#', 'Ab': 'G#', 'Eb': 'D#', 'Bb': 'A#'
    }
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

  // Fallback - shouldn't happen
  return '1A'
}

function relativeKey(key: string, scale: 'major' | 'minor'): string {
  // Relative major/minor pairs
  const relatives: Record<string, { major: string; minor: string }> = {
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

  // Normalize key for lookup (handle both sharp and flat notation)
  let normKey = key
  // Convert to the format used in the relatives map
  const flatToSharp: Record<string, string> = {
    'Gb': 'F#', 'Db': 'C#', 'Ab': 'G#', 'Eb': 'D#', 'Bb': 'A#',
    'F#': 'F#', 'C#': 'C#', 'G#': 'G#', 'D#': 'D#', 'A#': 'A#'
  }
  const sharpToFlat: Record<string, string> = {
    'F#': 'Gb', 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb', 'A#': 'Bb',
    'Gb': 'Gb', 'Db': 'Db', 'Ab': 'Ab', 'Eb': 'Eb', 'Bb': 'Bb'
  }

  // Try direct match first, then convert
  let entry = relatives[key]
  if (!entry) {
    normKey = flatToSharp[key] || sharpToFlat[key] || key
    entry = relatives[normKey]
  }
  if (!entry) return ''

  return scale === 'major' ? entry.minor : entry.major
}

async function analyzeTempo(audioData: Float32Array, sampleRate: number) {
  const es = await initEssentia()

  // Convert Float32Array to essentia VectorFloat
  const signalVec = es.arrayToVector(audioData)

  try {
    // RhythmExtractor2013 with multifeature method
    // Parameters: signal, maxTempo=210, method='multifeature', minTempo=50
    const rhythmResult = es.RhythmExtractor2013(signalVec, 210, 'multifeature', 50)

    // PercivalBpmEstimator for cross-check
    // Parameters: signal, frameSize=1024, frameSizeOSS=2048, hopSize=128, hopSizeOSS=128, maxBPM=210, minBPM=50, sampleRate
    const percivalResult = es.PercivalBpmEstimator(signalVec, 1024, 2048, 128, 128, 210, 50, sampleRate)

    const bpm = rhythmResult.bpm
    const confidence = rhythmResult.confidence
    const bpmIntervals = rhythmResult.bpmIntervals

    // Refine precision using median of bpmIntervals
    let refinedBpm = bpm
    if (bpmIntervals && bpmIntervals.length > 0) {
      const intervals = es.vectorToArray(bpmIntervals)
      // Sort and find median
      const sorted = intervals.slice().sort((a: number, b: number) => a - b)
      const medianInterval = sorted[Math.floor(sorted.length / 2)]
      const medianBpm = 60 / medianInterval
      if (Math.abs(medianBpm - bpm) <= 1.5) {
        refinedBpm = medianBpm
      }
    }

    // Octave resolution - improved logic for modern beats (trap/drill/hip-hop)
    // If RhythmExtractor and Percival disagree by ~x2 or ~x0.5 (within 10%)
    let finalBpm = refinedBpm
    const percivalBpm = percivalResult.bpm
    const ratio = percivalBpm / refinedBpm
    let octaveAmbiguous = false

    if (Math.abs(ratio - 2) < 0.1 || Math.abs(ratio - 0.5) < 0.1) {
      octaveAmbiguous = true
      // They disagree by octave - pick the candidate in 70-200 range closest to Percival
      // This handles modern genres where true tempo is often at half the detected value
      const candidates = [refinedBpm, refinedBpm * 2, refinedBpm / 2].filter((b: number) => b >= 70 && b <= 200)
      if (candidates.length > 0) {
        finalBpm = candidates.reduce((a: number, b: number) =>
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

    // Round to nearest integer, but keep one decimal if within 0.15 of x.5
    let displayBpm: number
    const decimal = finalBpm - Math.floor(finalBpm)
    if (Math.abs(decimal - 0.5) <= 0.15) {
      displayBpm = Math.round(finalBpm * 10) / 10
    } else {
      displayBpm = Math.round(finalBpm)
    }

    // Generate alternatives (half/double) filtered to 50-220
    const alternatives = [displayBpm / 2, displayBpm * 2]
      .filter(b => b >= 50 && b <= 220)
      .map(b => Math.round(b))

    // Confidence from RhythmExtractor2013 (0-5.32 scale)
    let confLevel: 'low' | 'medium' | 'high' = 'low'
    if (confidence >= 3.5) confLevel = 'high'
    else if (confidence >= 1.5) confLevel = 'medium'

    // Clean up vectors
    signalVec.delete()
    if (rhythmResult.ticks) rhythmResult.ticks.delete()
    if (rhythmResult.estimates) rhythmResult.estimates.delete()
    if (rhythmResult.bpmIntervals) rhythmResult.bpmIntervals.delete()
    if (percivalResult) {
      // PercivalBpmEstimator returns just { bpm }
    }

    return {
      bpm: displayBpm,
      alternatives,
      confidence: confLevel
    }
  } catch (error) {
    signalVec.delete()
    throw error
  }
}

async function analyzeKey(audioData: Float32Array, sampleRate: number) {
  const es = await initEssentia()

  // Convert Float32Array to essentia VectorFloat
  const signalVec = es.arrayToVector(audioData)

  try {
    // First, try to get tuning frequency
    let tuningFrequency = 440
    try {
      const tuningResult = es.TuningFrequencyExtractor(signalVec, 4096, 4096)
      if (tuningResult && tuningResult.tuningFrequency) {
        // tuningFrequency is a VectorFloat, extract the average value
        const freqArray = es.vectorToArray(tuningResult.tuningFrequency)
        tuningFrequency = freqArray.reduce((a: number, b: number) => a + b, 0) / freqArray.length
      }
    } catch {
      // TuningFrequencyExtractor might not be available, use default
    }

    // Profiles to test with weights
    const profiles = [
      { name: 'edma', weight: 2 },
      { name: 'bgate', weight: 2 },
      { name: 'temperley', weight: 1 },
      { name: 'krumhansl', weight: 1 },
      { name: 'shaath', weight: 1 }
    ]

    const votes: Record<string, { key: string; scale: 'major' | 'minor'; strength: number; weight: number }> = {}

    for (const profile of profiles) {
      try {
        const result = es.KeyExtractor(
          signalVec,
          true,           // averageDetuningCorrection
          4096,           // frameSize
          4096,           // hopSize
          36,             // hpcpSize
          3500,           // maxFrequency
          60,             // maximumSpectralPeaks
          25,             // minFrequency
          0.2,            // pcpThreshold
          profile.name,   // profileType
          sampleRate,     // sampleRate
          0.0001,         // spectralPeaksThreshold
          tuningFrequency,// tuningFrequency
          'cosine',       // weightType
          'hann'          // windowType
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
    let winner: { key: string; scale: 'major' | 'minor'; strength: number } | null = null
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
      return null
    }

    // Determine confidence from vote agreement
    let confLevel: 'low' | 'medium' | 'high' = 'low'
    if (agreeingProfiles === profiles.length) confLevel = 'high'
    else if (agreeingProfiles >= 3) confLevel = 'medium'

    // Normalize key name for display (use common enharmonic names)
    const displayKey = winner.key
      .replace('A#', 'Bb')
      .replace('D#', 'Eb')
      .replace('G#', 'Ab')
      .replace('C#', 'Db')
    // Keep F#, C#, G# for minor keys

    const label = `${displayKey} ${winner.scale}`
    const camelot = camelotFromKey(displayKey, winner.scale)
    const relative = relativeKey(displayKey, winner.scale)

    // Clean up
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

// Handle messages from main thread
parentPort?.on('message', async (message: WorkerMessage) => {
  try {
    if (message.type === 'analyzeTempo') {
      const result = await analyzeTempo(message.audioData, message.sampleRate)
      parentPort?.postMessage({
        type: 'tempoResult',
        requestId: message.requestId,
        data: result
      } as TempoResponse)
    } else if (message.type === 'analyzeKey') {
      const result = await analyzeKey(message.audioData, message.sampleRate)
      parentPort?.postMessage({
        type: 'keyResult',
        requestId: message.requestId,
        data: result
      } as KeyResponse)
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    if (message.type === 'analyzeTempo') {
      parentPort?.postMessage({
        type: 'tempoResult',
        requestId: message.requestId,
        data: null,
        error: errorMsg
      } as TempoResponse)
    } else {
      parentPort?.postMessage({
        type: 'keyResult',
        requestId: message.requestId,
        data: null,
        error: errorMsg
      } as KeyResponse)
    }
  }
})

// Signal ready
parentPort?.postMessage({ type: 'ready' })