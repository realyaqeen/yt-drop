import { useCallback, useEffect, useRef, useState } from 'react'
import Header from './components/Header'
import UrlInput from './components/UrlInput'
import FormatSelector from './components/FormatSelector'
import DownloadButton from './components/DownloadButton'
import HistoryPanel from './components/HistoryPanel'
import { DownloadStatus, HistoryItem, OutputFormat } from './types'
import { isYouTubeUrl } from './utils/youtube'

function App(): JSX.Element {
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState<OutputFormat>('mp3')
  const [status, setStatus] = useState<DownloadStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [history] = useState<HistoryItem[]>([])
  const simTimer = useRef<number | null>(null)

  const isValid = isYouTubeUrl(url)
  const busy = status === 'fetching' || status === 'downloading' || status === 'converting'

  const handlePasteButton = useCallback(async () => {
    const text = await window.api.readClipboard()
    if (text) setUrl(text.trim())
  }, [])

  // Global Ctrl+V: paste into the URL field even when the input is not focused
  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const target = e.target as HTMLElement | null
      if (target && target.tagName === 'INPUT') return // input handles its own paste
      const text = e.clipboardData?.getData('text')
      if (text && !busy) setUrl(text.trim())
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [busy])

  const clearSim = (): void => {
    if (simTimer.current !== null) {
      window.clearInterval(simTimer.current)
      simTimer.current = null
    }
  }

  // TEMPORARY: simulates a download so the UI states can be reviewed.
  // Replaced by the real yt-dlp/FFmpeg engine in Phase 5.
  const handleStart = (): void => {
    setStatus('downloading')
    setProgress(0)
    simTimer.current = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearSim()
          setStatus('converting')
          window.setTimeout(() => setStatus('done'), 900)
          return 100
        }
        return p + 4
      })
    }, 80)
  }

  const handleCancel = (): void => {
    clearSim()
    setStatus('cancelled')
  }

  const handleReset = (): void => {
    clearSim()
    setStatus('idle')
    setProgress(0)
    setUrl('')
  }

  useEffect(() => clearSim, [])

  return (
    <div className="app">
      <Header />

      <main className="content">
        <UrlInput
          value={url}
          isValid={isValid}
          disabled={busy}
          onChange={setUrl}
          onPaste={handlePasteButton}
          onClear={() => setUrl('')}
        />

        <FormatSelector value={format} disabled={busy} onChange={setFormat} />

        <DownloadButton
          status={status}
          progress={progress}
          canStart={isValid && status === 'idle'}
          onStart={handleStart}
          onCancel={handleCancel}
          onReset={handleReset}
        />
      </main>

      <HistoryPanel items={history} />
    </div>
  )
}

export default App