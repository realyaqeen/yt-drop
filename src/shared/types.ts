export type OutputFormat = 'mp3' | 'wav' | 'mp4'

export type DownloadStatus =
  | 'idle'
  | 'fetching'
  | 'downloading'
  | 'converting'
  | 'done'
  | 'error'
  | 'cancelled'

export type ErrorCode =
  | 'INVALID_URL'
  | 'YTDLP_MISSING'
  | 'FFMPEG_MISSING'
  | 'DUPLICATE'
  | 'NETWORK'
  | 'UNAVAILABLE'
  | 'DISK_SPACE'
  | 'PERMISSION'
  | 'CONVERSION'
  | 'OUTPUT_MISSING'
  | 'UNKNOWN'

// Video resolution cap for MP4. 'best' keeps the highest available.
export const MP4_QUALITIES = ['best', '2160', '1440', '1080', '720', '480', '360'] as const
export type Mp4Quality = (typeof MP4_QUALITIES)[number]

export interface VideoMeta {
  id: string
  title: string
  thumbnail: string
  duration: number
  uploader: string
}

export interface StartDownloadRequest {
  url: string
  format: OutputFormat
  quality?: Mp4Quality
  title: string
  videoId: string
  uploader: string
  thumbnail: string
  duration: number
}
export type StartDownloadResult =
  | { ok: true; taskId: string }
  | { ok: false; code: ErrorCode; detail?: string }

export type DownloadEvent =
  | { taskId: string; type: 'status'; status: 'downloading' | 'converting' }
  | { taskId: string; type: 'progress'; percent: number; speed: string; eta: string }
  | { taskId: string; type: 'done'; filePath: string; fileName: string; size: number }
  | { taskId: string; type: 'error'; code: ErrorCode; detail?: string }
  | { taskId: string; type: 'cancelled' }

// Labels/hints are rendered by the renderer's i18n layer; only values live here.
export const FORMAT_OPTIONS: { value: OutputFormat }[] = [
  { value: 'mp3' },
  { value: 'wav' },
  { value: 'mp4' }
]

export type AnalysisErrorCode =
  | 'INVALID_FILE'
  | 'FILE_NOT_FOUND'
  | 'UNSUPPORTED_FORMAT'
  | 'DECODE_FAILED'
  | 'AUDIO_TOO_SHORT'
  | 'ESSENTIA_ERROR'
  | 'UNKNOWN'

export interface TempoResult {
  bpm: number
  alternatives: number[]
  confidence: 'low' | 'medium' | 'high'
}

export interface KeyResult {
  key: string
  scale: 'major' | 'minor'
  label: string
  camelot: string
  relative: string
  confidence: 'low' | 'medium' | 'high'
  strength: number
}

export interface HistoryItem {
  id: string            // unique id
  videoId: string       // YouTube video id (for thumbnail cache)
  title: string
  uploader: string
  thumbnail: string     // remote YouTube url (for history list display)
  thumbnailLocal: string // local cached jpg (for drag icon)
  format: OutputFormat
  fileName: string
  filePath: string
  size: number
  createdAt: string     // ISO
  bpm?: number | null   // detected tempo (filled after analysis)
  bpmAlternatives?: number[] | null
  key?: string | null   // detected musical key (e.g. "A minor")
  camelot?: string | null // camelot notation (e.g. "8A")
}