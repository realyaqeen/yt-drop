import DraggableFile from './DraggableFile'
import AnalysisBadges from './AnalysisBadges'
import { OutputFormat } from '../types'
import { formatSize } from '../i18n'
import { useI18n } from '../i18n'

interface CompletedCardProps {
  fileName: string
  filePath: string
  iconPath?: string
  format: OutputFormat
  size: number
  bpm?: number | null
  key?: string | null
  analyzing?: boolean
  onShowInFolder: () => void
}

function CompletedCard({
  fileName,
  filePath,
  iconPath,
  format,
  size,
  bpm,
  key,
  analyzing,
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
        <AnalysisBadges bpm={bpm} key={key} analyzing={analyzing} />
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
