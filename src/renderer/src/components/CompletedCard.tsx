import DraggableFile from './DraggableFile'
import AnalysisBadges from './AnalysisBadges'
import { OutputFormat } from '../types'
import { formatSize } from '../i18n'
import { useI18n } from '../i18n'
import { useState } from 'react'

interface CompletedCardProps {
  fileName: string
  filePath: string
  iconPath?: string
  format: OutputFormat
  size: number
  bpm?: number | null
  bpmAlternatives?: number[] | null
  key?: string | null
  camelot?: string | null
  analyzing?: boolean
  onShowInFolder: () => void
  onCheckTempo: () => void
  onCheckKey: () => void
}

function CompletedCard({
  fileName,
  filePath,
  iconPath,
  format,
  size,
  bpm,
  bpmAlternatives,
  key,
  camelot,
  analyzing,
  onShowInFolder,
  onCheckTempo,
  onCheckKey
}: CompletedCardProps): JSX.Element {
  const { t } = useI18n()
  const [analyzingTempo, setAnalyzingTempo] = useState(false)
  const [analyzingKey, setAnalyzingKey] = useState(false)

  const handleCheckTempo = async () => {
    setAnalyzingTempo(true)
    await onCheckTempo()
    setAnalyzingTempo(false)
  }

  const handleCheckKey = async () => {
    setAnalyzingKey(true)
    await onCheckKey()
    setAnalyzingKey(false)
  }

  const hasStoredTempo = bpm != null
  const hasStoredKey = key != null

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
        <AnalysisBadges
          bpm={bpm}
          bpmAlternatives={bpmAlternatives}
          key={key}
          camelot={camelot}
          analyzingTempo={analyzing || analyzingTempo}
          analyzingKey={analyzing || analyzingKey}
          onCheckTempo={handleCheckTempo}
          onCheckKey={handleCheckKey}
          hasStoredTempo={hasStoredTempo}
          hasStoredKey={hasStoredKey}
        />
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