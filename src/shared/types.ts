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

export const FORMAT_OPTIONS: { value: OutputFormat; label: string; hint: string }[] = [
  { value: 'mp3', label: 'MP3', hint: 'Audio' },
  { value: 'wav', label: 'WAV', hint: 'Audio · lossless' },
  { value: 'mp4', label: 'MP4', hint: 'Video' }
]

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
}