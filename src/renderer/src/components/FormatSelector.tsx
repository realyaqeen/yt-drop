import { FORMAT_OPTIONS, OutputFormat } from '../types'

interface FormatSelectorProps {
  value: OutputFormat
  disabled: boolean
  onChange: (format: OutputFormat) => void
}

function FormatSelector({ value, disabled, onChange }: FormatSelectorProps): JSX.Element {
  return (
    <div className="format-selector" role="radiogroup" aria-label="Output format">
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
            <span className="format-label">{opt.label}</span>
            <span className="format-hint">{opt.hint}</span>
          </button>
        )
      })}
    </div>
  )
}

export default FormatSelector