import { FORMAT_OPTIONS, Mp4Quality, MP4_QUALITIES, OutputFormat } from '../types'
import { useI18n } from '../i18n'

interface FormatSelectorProps {
  value: OutputFormat
  quality: Mp4Quality
  disabled: boolean
  onChange: (format: OutputFormat) => void
  onQualityChange: (quality: Mp4Quality) => void
}

function FormatSelector({
  value,
  quality,
  disabled,
  onChange,
  onQualityChange
}: FormatSelectorProps): JSX.Element {
  const { t, fmtFormatLabel, fmtFormatHint, fmtQuality } = useI18n()

  return (
    <div className="format-block">
      <div className="format-selector" role="radiogroup" aria-label={t.formatVideo}>
        {FORMAT_OPTIONS.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              className={`format-option ${active ? 'is-active' : ''}`}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
            >
              <span className="format-label">{fmtFormatLabel(opt.value)}</span>
              <span className="format-hint">{fmtFormatHint(opt.value)}</span>
            </button>
          )
        })}
      </div>

      {value === 'mp4' && (
        <div className="quality-selector">
          <label className="quality-label" htmlFor="mp4-quality">
            {t.qualityLabel}
          </label>
          <select
            id="mp4-quality"
            className="quality-select"
            value={quality}
            disabled={disabled}
            onChange={(e) => onQualityChange(e.target.value as Mp4Quality)}
          >
            {MP4_QUALITIES.map((q) => (
              <option key={q} value={q}>
                {fmtQuality(q)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

export default FormatSelector
