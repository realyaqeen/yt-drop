import { HistoryItem } from '../types'

interface HistoryPanelProps {
  items: HistoryItem[]
}

function HistoryPanel({ items }: HistoryPanelProps): JSX.Element {
  return (
    <section className="history">
      <div className="history-header">
        <span className="history-title">History</span>
        <span className="history-count">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="history-empty">Completed downloads will appear here.</div>
      ) : (
        <ul className="history-list">
          {items.map((item) => (
            <li key={item.id} className="history-item">
              <span className="history-item-title">{item.title}</span>
              <span className="history-item-format">{item.format.toUpperCase()}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default HistoryPanel