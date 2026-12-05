import { DownloadStatus } from '../types'

interface DownloadButtonProps {
  status: DownloadStatus
  progress: number // 0-100
  canStart: boolean
  onStart: () => void
  onCancel: () => void
  onReset: () => void
}

const LABELS: Record<DownloadStatus, string> = {
  idle: 'DOWNLOAD',
  fetching: 'Fetching info…',
  downloading: 'Downloading',
  converting: 'Converting…',
  done: 'DONE',
  error: 'Failed · Try again',
  cancelled: 'Cancelled · Try again'
}

function DownloadButton({
  status,
  progress,
  canStart,
  onStart,
  onCancel,
  onReset
}: DownloadButtonProps): JSX.Element {
  const busy = status === 'fetching' || status === 'downloading' || status === 'converting'

  if (busy) {
    return (
      <div className="download-row">
        <div className="download-btn is-busy" aria-live="polite">
          <div className="download-progress" style={{ width: `${progress}%` }} />
          <span className="download-label">
            {LABELS[status]}
            {status === 'downloading' ? ` ${Math.round(progress)}%` : ''}
          </span>
        </div>
        <button type="button" className="cancel-btn" onClick={onCancel} title="Cancel">
          ✕
        </button>
      </div>
    )
  }

  if (status === 'done') {
    return (
      <button type="button" className="download-btn is-done" onClick={onReset}>
        <span className="download-label">✓ DONE · New download</span>
      </button>
    )
  }

  if (status === 'error' || status === 'cancelled') {
    return (
      <button type="button" className="download-btn is-error" onClick={onReset}>
        <span className="download-label">{LABELS[status]}</span>
      </button>
    )
  }

  return (
    <button type="button" className="download-btn" disabled={!canStart} onClick={onStart}>
      <span className="download-label">{LABELS.idle}</span>
    </button>
  )
}

export default DownloadButton