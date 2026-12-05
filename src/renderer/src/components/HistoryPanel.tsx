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
  onAnalyze: (id: string) => void
}

function HistoryPanel({
  items,
  onRemove,
  onShowInFolder,
  onClear,
  onAnalyze
}: HistoryPanelProps): JSX.Element {
  const { t } = useI18n()
  const [openId, setOpenId] = useState<string | null>(null)
  const [analyzingId, setAnalyzingId] = useState<string | null>(null)

  const handleAnalyze = async (id: string): Promise<void> => {
    setAnalyzingId(id)
    await onAnalyze(id)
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
            const isAnalyzing = analyzingId === item.id
            const hasBpm = item.bpm != null
            const hasKey = !!item.key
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
                      key={item.key}
                      analyzing={isAnalyzing}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div className="history-actions">
                    {!isAnalyzed && (
                      <button
                        type="button"
                        className="is-primary"
                        onClick={() => handleAnalyze(item.id)}
                        disabled={isAnalyzing}
                      >
                        {isAnalyzing ? t.analyzingShort : t.reanalyze}
                      </button>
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
