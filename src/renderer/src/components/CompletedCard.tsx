import { OutputFormat } from '../types'

interface CompletedCardProps {
  fileName: string
  filePath: string
  format: OutputFormat
  size: number
  onShowInFolder: () => void
}

function formatSize(bytes: number): string {
  if (bytes <= 0) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

function CompletedCard({
  fileName,
  format,
  size,
  onShowInFolder
}: CompletedCardProps): JSX.Element {
  return (
    <div className="completed-card">
      <div className="completed-badge">✓</div>

      <div className="completed-info">
        <p className="completed-name" title={fileName}>
          {fileName}
        </p>
        <p className="completed-sub">
          {format.toUpperCase()}
          {size > 0 ? ` · ${formatSize(size)}` : ''}
        </p>
      </div>

      <button type="button" className="completed-action" onClick={onShowInFolder}>
        فتح المجلد
      </button>
    </div>
  )
}

export default CompletedCard