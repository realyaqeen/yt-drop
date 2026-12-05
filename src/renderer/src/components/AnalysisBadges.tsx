import { useI18n } from '../i18n'

interface AnalysisBadgesProps {
  bpm?: number | null
  key?: string | null
  analyzing?: boolean
}

// Compact pill badges showing the detected tempo and musical key.
// When the analysis is still running (or has not been done yet) they show a
// subtle pending state instead of numbers.
function AnalysisBadges({ bpm, key, analyzing }: AnalysisBadgesProps): JSX.Element {
  const { t } = useI18n()

  if (analyzing) {
    return (
      <div className="analysis-badges">
        <span className="analysis-badge is-pending">{t.analyzingShort}…</span>
      </div>
    )
  }

  return (
    <div className="analysis-badges">
      {bpm != null ? (
        <span className="analysis-badge">
          <b>{bpm}</b> BPM
        </span>
      ) : (
        <span className="analysis-badge is-pending">— BPM</span>
      )}
      {key ? (
        <span className="analysis-badge is-key">{key}</span>
      ) : (
        <span className="analysis-badge is-pending">{t.noKey}</span>
      )}
    </div>
  )
}

export default AnalysisBadges
