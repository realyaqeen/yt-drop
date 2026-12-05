import { useState } from 'react'
import DraggableFile from './DraggableFile'
import AnalysisBadges from './AnalysisBadges'
import { HistoryItem } from '../types'
import { useI18n, formatDate } from '../i18n'

interface HistoryPanelProps {
  items: HistoryItem[]
  onRemove: (id: string, deleteFile: boolean) => void
  onShowInFolder: (filePath: string) => void
  onClear: () => void
  onCheckTempo: (filePath: string) => Promise<void>
  onCheckKey: (filePath: string) => Promise<void>
}

function HistoryPanel({
  items,
  onRemove,
  onShowInFolder,
  onClear,
  onCheckTempo,
  onCheckKey
}: HistoryPanelProps): JSX.Element {
  const { t } = useI18n()
  const [openId, setOpenId] = useState<string | null>(null)
  const [analyzingId, setAnalyzingId] = useState<{ id: string; type: 'tempo' | 'key' } | null>(null)

  const handleCheckTempo = async (id: string, filePath: string): Promise<void> => {
    setAnalyzingId({ id, type: 'tempo' })
    await onCheckTempo(filePath)
    setAnalyzingId(null)
  }

  const handleCheckKey = async (id: string, filePath: string): Promise<void> => {
    setAnalyzingId({ id, type: 'key' })
    await onCheckKey(filePath)
    setAnalyzingId(null)
  }

  return (
    <section className="history">
      <div className="history-header">
        <span className="history-title">{t.historyTitle}</span>
        <div className="history-header-right">
          <span className="history-count">{items.length}</span>
          {items.length > 0 && (
            <button
              type="button"
              className="history-clear"
              onClick={onClear}
              title={t.clearHistoryConfirm}
            >
              🗑
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="history-empty">{t.historyEmpty}</div>
      ) : (
        <ul className="history-list">
          {items.map((item) => {
            const isOpen = openId === item.id
            const isAnalyzingTempo = analyzingId?.id === item.id && analyzingId?.type === 'tempo'
            const isAnalyzingKey = analyzingId?.id === item.id && analyzingId?.type === 'key'
            const hasBpm = item.bpm != null
            const hasKey = !!item.key
            const hasCamelot = !!item.camelot
            const isAnalyzed = hasBpm || hasKey

            return (
              <DraggableFile
                key={item.id}
                filePath={item.filePath}
                iconPath={item.thumbnailLocal || undefined}
                className={`history-item ${isOpen ? 'is-open' : ''}`}
                title={t.dragFileAnywhere}
              >
                <div className="history-row">
                  {/* Thumbnail */}
                  <div className="history-thumb-wrap">
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt=""
                        className="history-thumb"
                        draggable={false}
                      />
                    ) : (
                      <div className="history-thumb-fallback">▸</div>
                    )}
                    <span className="history-format-badge">{item.format.toUpperCase()}</span>
                  </div>

                  <button
                    type="button"
                    className="history-info"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                  >
                    <span className="history-item-title">{item.title}</span>
                    <span className="history-item-meta">
                      {item.uploader ? `${item.uploader} · ` : ''}
                      {formatDate(item.createdAt)}
                    </span>
                    <AnalysisBadges
                      bpm={item.bpm}
                      bpmAlternatives={item.bpmAlternatives}
                      key={item.key}
                      camelot={item.camelot}
                      analyzingTempo={isAnalyzingTempo}
                      analyzingKey={isAnalyzingKey}
                      hasStoredTempo={hasBpm}
                      hasStoredKey={hasKey}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div className="history-actions">
                    {!hasBpm && (
                      <button
                        type="button"
                        className="is-primary"
                        onClick={() => handleCheckTempo(item.id, item.filePath)}
                        disabled={isAnalyzingTempo}
                      >
                        {isAnalyzingTempo ? t.checkingTempo : t.checkTempo}
                      </button>
                    )}
                    {!hasKey && (
                      <button
                        type="button"
                        className="is-primary"
                        onClick={() => handleCheckKey(item.id, item.filePath)}
                        disabled={isAnalyzingKey}
                      >
                        {isAnalyzingKey ? t.checkingKey : t.checkKey}
                      </button>
                    )}
                    {(hasBpm || hasKey) && (
                      <>
                        {hasBpm && (
                          <button
                            type="button"
                            className="is-secondary"
                            onClick={() => handleCheckTempo(item.id, item.filePath)}
                            disabled={isAnalyzingTempo}
                          >
                            {t.recheck} {t.checkTempo.toLowerCase()}
                          </button>
                        )}
                        {hasKey && (
                          <button
                            type="button"
                            className="is-secondary"
                            onClick={() => handleCheckKey(item.id, item.filePath)}
                            disabled={isAnalyzingKey}
                          >
                            {t.recheck} {t.checkKey.toLowerCase()}
                          </button>
                        )}
                      </>
                    )}
                    <button type="button" onClick={() => onShowInFolder(item.filePath)}>
                      {t.openFolder}
                    </button>
                    <button type="button" onClick={() => onRemove(item.id, false)}>
                      {t.removeFromHistory}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        if (confirm(t.deleteFileConfirm)) {
                          onRemove(item.id, true)
                        }
                      }}
                    >
                      {t.deleteFile}
                    </button>
                  </div>
                )}
              </DraggableFile>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default HistoryPanel