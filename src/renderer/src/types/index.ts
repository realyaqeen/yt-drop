export type {
  OutputFormat,
  DownloadStatus,
  ErrorCode,
  VideoMeta,
  StartDownloadRequest,
  StartDownloadResult,
  DownloadEvent
} from '@shared/types'

export { FORMAT_OPTIONS } from '@shared/types'

export interface HistoryItem {
  id: string
  title: string
  thumbnail: string
  format: import('@shared/types').OutputFormat
  status: import('@shared/types').DownloadStatus
  fileName: string
  filePath: string
  createdAt: string
}