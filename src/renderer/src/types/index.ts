export type OutputFormat = 'mp3' | 'wav' | 'mp4'

export type DownloadStatus =
  | 'idle'
  | 'fetching'
  | 'downloading'
  | 'converting'
  | 'done'
  | 'error'
  | 'cancelled'

export interface VideoMeta {
  id: string
  title: string
  thumbnail: string
  duration?: number // seconds
}

export interface HistoryItem {
  id: string
  title: string
  thumbnail: string
  format: OutputFormat
  status: DownloadStatus
  fileName: string
  filePath: string
  createdAt: string // ISO date
}

export const FORMAT_OPTIONS: { value: OutputFormat; label: string; hint: string }[] = [
  { value: 'mp3', label: 'MP3', hint: 'Audio' },
  { value: 'wav', label: 'WAV', hint: 'Audio · lossless' },
  { value: 'mp4', label: 'MP4', hint: 'Video' }
]