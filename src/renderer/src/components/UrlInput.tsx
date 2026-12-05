import { useRef } from 'react'

interface UrlInputProps {
  value: string
  isValid: boolean
  disabled: boolean
  onChange: (value: string) => void
  onPaste: () => void
  onClear: () => void
}

function UrlInput({ value, isValid, disabled, onChange, onPaste, onClear }: UrlInputProps): JSX.Element {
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
        placeholder="Paste a YouTube link…"
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />

      {hasText ? (
        <button type="button" className="url-btn" onClick={onClear} disabled={disabled} title="Clear">
          ✕
        </button>
      ) : (
        <button type="button" className="url-btn" onClick={onPaste} disabled={disabled} title="Paste (Ctrl+V)">
          Paste
        </button>
      )}
    </div>
  )
}

export default UrlInput