import DraggableFile from './DraggableFile'
import { OutputFormat } from '../types'
import { formatSize } from '../i18n'
import { useI18n } from '../i18n'

interface CompletedCardProps {
  fileName: string
  filePath: string
  iconPath?: string
  format: OutputFormat
  size: number
  onShowInFolder: () => void
}

function CompletedCard({
  fileName,
  filePath,
  iconPath,
  format,
  size,
  onShowInFolder
}: CompletedCardProps): JSX.Element {
  const { t } = useI18n()

  return (
    <DraggableFile
      filePath={filePath}
      iconPath={iconPath}
      className="completed-card"
      title={t.dragToFl}
    >
      <div className="completed-badge">✓</div>

      <div className="completed-info">
        <p className="completed-name" title={fileName}>
          {fileName}
        </p>
        <p className="completed-sub">
          {format.toUpperCase()}
          {size > 0 ? ` · ${formatSize(size)}` : ''} · {t.dragOut}
        </p>
      </div>

      <button
        type="button"
        className="completed-action"
        onClick={(e) => {
          e.stopPropagation()
          onShowInFolder()
        }}
      >
        {t.openFolder}
      </button>
    </DraggableFile>
  )
}

export default CompletedCard
