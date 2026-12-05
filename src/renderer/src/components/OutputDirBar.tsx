import { useI18n } from '../i18n'

interface OutputDirBarProps {
  dir: string
  disabled: boolean
  onChange: () => void
  onOpen: () => void
}

function OutputDirBar({ dir, disabled, onChange, onOpen }: OutputDirBarProps): JSX.Element {
  const { t } = useI18n()

  return (
    <div className="outdir-bar">
      <button type="button" className="outdir-path" onClick={onOpen} title={dir}>
        <span className="outdir-icon">📁</span>
        <span className="outdir-text">{dir || '…'}</span>
      </button>
      <button type="button" className="outdir-change" onClick={onChange} disabled={disabled}>
        {t.changeDir}
      </button>
    </div>
  )
}

export default OutputDirBar
