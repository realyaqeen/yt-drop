import { useI18n } from '../i18n'
import type { TempoResult, KeyResult } from '../types'

interface AnalysisBadgesProps {
  bpm?: number | null
  bpmAlternatives?: number[] | null
  key?: string | null
  camelot?: string | null
  analyzingTempo?: boolean
  analyzingKey?: boolean
  onCheckTempo?: () => void
  onCheckKey?: () => void
  hasStoredTempo?: boolean
  hasStoredKey?: boolean
}

function AnalysisBadges({
  bpm,
  bpmAlternatives,
  key,
  camelot,
  analyzingTempo,
  analyzingKey,
  onCheckTempo,
  onCheckKey,
  hasStoredTempo,
  hasStoredKey
}: AnalysisBadgesProps): JSX.Element {
  const { t } = useI18n()

  const showTempoControls = onCheckTempo && (!hasStoredTempo || (bpm === null && !analyzingTempo))
  const showKeyControls = onCheckKey && (!hasStoredKey || (key === null && !analyzingKey))

  return (
    <div className="analysis-badges">
      {/* Tempo Badge */}
      <div className="analysis-badge-wrap">
        {analyzingTempo ? (
          <span className="analysis-badge is-pending" title={t.analyzing}>
            <span className="spinner" aria-hidden="true"></span>
            {t.analyzingShort}…
          </span>
        ) : bpm != null ? (
          <span className="analysis-badge" title={`${bpmAlternatives?.join(', ') || ''}`}>
            <b>{bpm}</b> BPM
            {bpmAlternatives && bpmAlternatives.length > 0 && (
              <span className="bpm-alts">({bpmAlternatives.join(' / ')})</span>
            )}
          </span>
        ) : showTempoControls ? (
          <button
            type="button"
            className="analysis-btn analysis-btn-tempo"
            onClick={onCheckTempo}
            disabled={analyzingTempo}
          >
            {t.checkTempo ?? 'Check Tempo'}
          </button>
        ) : (
          <span className="analysis-badge is-pending">— BPM</span>
        )}
      </div>

      {/* Key Badge */}
      <div className="analysis-badge-wrap">
        {analyzingKey ? (
          <span className="analysis-badge is-pending is-key" title={t.analyzing}>
            <span className="spinner" aria-hidden="true"></span>
            {t.analyzingShort}…
          </span>
        ) : key ? (
          <span className="analysis-badge is-key" title={camelot ? `Camelot: ${camelot}` : ''}>
            {key}
            {camelot && <span className="key-camelot">{camelot}</span>}
          </span>
        ) : showKeyControls ? (
          <button
            type="button"
            className="analysis-btn analysis-btn-key"
            onClick={onCheckKey}
            disabled={analyzingKey}
          >
            {t.checkKey ?? 'Check Key'}
          </button>
        ) : (
          <span className="analysis-badge is-pending is-key">{t.noKey}</span>
        )}
      </div>
    </div>
  )
}

export default AnalysisBadges