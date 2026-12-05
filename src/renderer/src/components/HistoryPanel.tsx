import { useState } from 'react'
import DraggableFile from './DraggableFile'
import { HistoryItem } from '../types'

interface HistoryPanelProps {
  items: HistoryItem[]
  onRemove: (id: string, deleteFile: boolean) => void
  onShowInFolder: (filePath: string) => void
  onClear: () => void
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()

  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString()
}

function HistoryPanel({
  items,
  onRemove,
  onShowInFolder,
  onClear
}: HistoryPanelProps): JSX.Element {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <section className="history">
      <div className="history-header">
        <span className="history-title">History</span>
        <div className="history-header-right">
          <span className="history-count">{items.length}</span>
          {items.length > 0 && (
            <button
              type="button"
              className="history-clear"
              onClick={onClear}
              title="مسح الكل"
            >
              🗑
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="history-empty">الملفات المحمّلة هتظهر هنا.</div>
      ) : (
        <ul className="history-list">
          {items.map((item) => {
            const isOpen = openId === item.id
            return (
              <li key={item.id} className={`history-item ${isOpen ? 'is-open' : ''}`}>
                <div className="history-row">
                  {/* Thumbnail is the drag handle */}
                  <DraggableFile
                    filePath={item.filePath}
                    iconPath={item.thumbnailLocal || undefined}
                    className="history-thumb-wrap"
                    title="اسحب الصورة لـ FL Studio"
                  >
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
                  </DraggableFile>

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
                  </button>
                </div>

                {isOpen && (
                  <div className="history-actions">
                    <button type="button" onClick={() => onShowInFolder(item.filePath)}>
                      فتح المجلد
                    </button>
                    <button type="button" onClick={() => onRemove(item.id, false)}>
                      إزالة من السجل
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        if (confirm('حذف الملف نفسه من الجهاز؟')) {
                          onRemove(item.id, true)
                        }
                      }}
                    >
                      حذف الملف
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default HistoryPanel