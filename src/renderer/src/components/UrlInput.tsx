import { useRef } from 'react'
import { useI18n } from '../i18n'

interface UrlInputProps {
  value: string
  isValid: boolean
  disabled: boolean
  onChange: (value: string) => void
  onPaste: () => void
  onClear: () => void
}

function UrlInput({ value, isValid, disabled, onChange, onPaste, onClear }: UrlInputProps): JSX.Element {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const hasText = value.trim().length > 0
  const stateClass = !hasText ? '' : isValid ? 'is-valid' : 'is-invalid'

  return (
    <div className={`url-input ${stateClass}`}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        disabled={disabled}
        placeholder={t.urlPlaceholder}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />

      {hasText ? (
        <button type="button" className="url-btn" onClick={onClear} disabled={disabled} title={t.clear}>
          ✕
        </button>
      ) : (
        <button type="button" className="url-btn" onClick={onPaste} disabled={disabled} title={t.pasteTooltip}>
          {t.paste}
        </button>
      )}
    </div>
  )
}

export default UrlInput
