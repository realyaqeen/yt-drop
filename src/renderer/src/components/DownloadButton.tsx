import { DownloadStatus } from '../types'

interface DownloadButtonProps {
  status: DownloadStatus
  progress: number
  speed: string
  eta: string
  canStart: boolean
  onStart: () => void
  onCancel: () => void
  onReset: () => void
}

function DownloadButton({
  status,
  progress,
  speed,
  eta,
  canStart,
  onStart,
  onCancel,
  onReset
}: DownloadButtonProps): JSX.Element {
  const busy = status === 'downloading' || status === 'converting'

  if (busy) {
    const label =
      status === 'converting'
        ? 'جاري التحويل…'
        : `${Math.round(progress)}%`

    return (
      <div className="download-wrap">
        <div className="download-row">
          <div className="download-btn is-busy" aria-live="polite">
            <div
              className={`download-progress ${status === 'converting' ? 'is-indeterminate' : ''}`}
              style={status === 'converting' ? undefined : { width: `${progress}%` }}
            />
            <span className="download-label">{label}</span>
          </div>
          <button type="button" className="cancel-btn" onClick={onCancel} title="Cancel">
            ✕
          </button>
        </div>
        {status === 'downloading' && (speed || eta) && (
          <div className="download-meta">
            {speed}
            {speed && eta ? ' · ' : ''}
            {eta ? `باقي ${eta}` : ''}
          </div>
        )}
      </div>
    )
  }

  if (status === 'done') {
    return (
      <button type="button" className="download-btn is-done" onClick={onReset}>
        <span className="download-label">تحميل جديد</span>
      </button>
    )
  }

  if (status === 'error' || status === 'cancelled') {
    return (
      <button type="button" className="download-btn is-error" onClick={onReset}>
        <span className="download-label">
          {status === 'cancelled' ? 'اتلغى · جرّب تاني' : 'فشل · جرّب تاني'}
        </span>
      </button>
    )
  }

  return (
    <button type="button" className="download-btn" disabled={!canStart} onClick={onStart}>
      <span className="download-label">DOWNLOAD</span>
    </button>
  )
}

export default DownloadButton