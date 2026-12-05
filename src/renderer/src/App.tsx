import { useCallback, useEffect, useRef, useState } from 'react'
import Header from './components/Header'
import UrlInput from './components/UrlInput'
import FormatSelector from './components/FormatSelector'
import DownloadButton from './components/DownloadButton'
import HistoryPanel from './components/HistoryPanel'
import VideoCard from './components/VideoCard'
import { DownloadStatus, HistoryItem, OutputFormat, VideoMeta } from './types'
import { isYouTubeUrl } from './utils/youtube'

function App(): JSX.Element {
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState<OutputFormat>('mp3')
  const [status, setStatus] = useState<DownloadStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [meta, setMeta] = useState<VideoMeta | null>(null)
  const [metaError, setMetaError] = useState<string | null>(null)
  const [history] = useState<HistoryItem[]>([])
  const simTimer = useRef<number | null>(null)
  const metaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isValid = isYouTubeUrl(url)
  const busy = status === 'fetching' || status === 'downloading' || status === 'converting'

  // Fetch metadata 600ms after the user stops typing a valid URL
  useEffect(() => {
    if (metaTimer.current) clearTimeout(metaTimer.current)
    setMeta(null)
    setMetaError(null)

    if (!isValid || busy) return

    metaTimer.current = setTimeout(async () => {
      setStatus('fetching')
      const result = await window.api.fetchMeta(url)
      if (result.ok && result.data) {
        setMeta(result.data as VideoMeta)
        setMetaError(null)
      } else {
        setMetaError(result.error ?? 'Could not fetch video info')
        setMeta(null)
      }
      setStatus('idle')
    }, 600)

    return () => {
      if (metaTimer.current) clearTimeout(metaTimer.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, isValid])

  const handlePasteButton = useCallback(async () => {
    const text = await window.api.readClipboard()
    if (text) setUrl(text.trim())
  }, [])

  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const target = e.target as HTMLElement | null
      if (target && target.tagName === 'INPUT') return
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

  // TEMPORARY simulation — replaced by real yt-dlp engine in Phase 5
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
    setMeta(null)
    setMetaError(null)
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
          onClear={handleReset}
        />

        {/* Show spinner while fetching metadata */}
        {status === 'fetching' && (
          <div className="meta-loading">جاري جلب معلومات الفيديو…</div>
        )}

        {/* Show error if metadata fetch failed */}
        {metaError && status === 'idle' && (
          <div className="meta-error">{metaError}</div>
        )}

        {/* Show video info card when metadata is ready */}
        {meta && status !== 'fetching' && (
          <VideoCard meta={meta} />
        )}

        <FormatSelector value={format} disabled={busy} onChange={setFormat} />

        <DownloadButton
          status={status}
          progress={progress}
          canStart={isValid && !!meta && status === 'idle'}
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