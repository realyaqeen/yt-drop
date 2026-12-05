import { useCallback, useEffect, useRef, useState } from 'react'
import Header from './components/Header'
import UrlInput from './components/UrlInput'
import FormatSelector from './components/FormatSelector'
import DownloadButton from './components/DownloadButton'
import HistoryPanel from './components/HistoryPanel'
import VideoCard from './components/VideoCard'
import CompletedCard from './components/CompletedCard'
import OutputDirBar from './components/OutputDirBar'
import { DownloadStatus, HistoryItem, Mp4Quality, OutputFormat, VideoMeta, TempoResult, KeyResult, AnalysisErrorCode } from './types'
import { isYouTubeUrl, normalizeYouTubeUrl } from './utils/youtube'
import { useI18n } from './i18n'

interface CompletedFile {
  fileName: string
  filePath: string
  format: OutputFormat
  size: number
  bpm?: number | null
  bpmAlternatives?: number[] | null
  key?: string | null
  camelot?: string | null
}

function App(): JSX.Element {
  const { t, fmtError, fmtAnalysisError } = useI18n()
  const [url, setUrl] = useState('')
  const [format, setFormat] = useState<OutputFormat>('mp3')
  const [quality, setQuality] = useState<Mp4Quality>('best')
  const [status, setStatus] = useState<DownloadStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [speed, setSpeed] = useState('')
  const [eta, setEta] = useState('')
  const [meta, setMeta] = useState<VideoMeta | null>(null)
  const [metaError, setMetaError] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [completed, setCompleted] = useState<CompletedFile | null>(null)
  const [outputDir, setOutputDir] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])

  const metaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const taskIdRef = useRef<string | null>(null)
  const lastTaskIdRef = useRef<string | null>(null)
  const formatRef = useRef<OutputFormat>(format)
  const qualityRef = useRef<Mp4Quality>(quality)

  const isValid = isYouTubeUrl(url)
  const busy = status === 'fetching' || status === 'downloading' || status === 'converting'

  useEffect(() => {
    formatRef.current = format
  }, [format])

  useEffect(() => {
    qualityRef.current = quality
  }, [quality])

  // Load the saved output folder once at startup
  useEffect(() => {
    window.api.getOutputDir().then(setOutputDir).catch(() => setOutputDir(''))
  }, [])

  // Load persisted history on startup
  useEffect(() => {
    window.api.listHistory().then(setHistory).catch(() => setHistory([]))
  }, [])

  // Listen to live events coming from the download engine
  useEffect(() => {
    const unsubscribe = window.api.onDownloadEvent((event) => {
      if (event.taskId !== taskIdRef.current) {
        return
      }

      switch (event.type) {
        case 'status':
          setStatus(event.status)
          break
        case 'progress':
          setProgress(event.percent)
          setSpeed(event.speed)
          setEta(event.eta)
          break
        case 'done':
          taskIdRef.current = null
          setStatus('done')
          setProgress(100)
          setSpeed('')
          setEta('')
          setCompleted({
            fileName: event.fileName,
            filePath: event.filePath,
            format: formatRef.current,
            size: event.size
          })
          // The main process already saved the item; refresh the list
          window.api
            .listHistory()
            .then(setHistory)
            .catch(() => {})
          break
        case 'error':
          taskIdRef.current = null
          setStatus('error')
          setDownloadError(fmtError(event.code))
          break
        case 'cancelled':
          taskIdRef.current = null
          setStatus('cancelled')
          setProgress(0)
          setSpeed('')
          setEta('')
          break
      }
    })

    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fmtError])

  // Fetch metadata 600ms after the user stops typing a valid URL
  useEffect(() => {
    if (metaTimer.current) clearTimeout(metaTimer.current)
    if (status === 'downloading' || status === 'converting' || status === 'done') return

    setMeta(null)
    setMetaError(null)

    if (!isValid) return

    metaTimer.current = setTimeout(async () => {
      setStatus('fetching')
      const result = await window.api.fetchMeta(url)
      if (result.ok && result.data) {
        setMeta(result.data)
        setMetaError(null)
      } else {
        setMeta(null)
        setMetaError(result.error ?? t.fetchingMeta)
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

  // Global Ctrl+V: paste even when the input is not focused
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

  const handleStart = async (): Promise<void> => {
    if (!meta) return
    const cleanUrl = normalizeYouTubeUrl(url)
    if (!cleanUrl) return

    setDownloadError(null)
    setCompleted(null)
    setProgress(0)
    setSpeed('')
    setEta('')
    setStatus('downloading')

    const result = await window.api.startDownload({
      url: cleanUrl,
      format,
      quality,
      title: meta.title,
      videoId: meta.id,
      uploader: meta.uploader,
      thumbnail: meta.thumbnail,
      duration: meta.duration
    })

    if (!result.ok) {
      taskIdRef.current = null
      setStatus('error')
      setDownloadError(fmtError(result.code))
      return
    }

    taskIdRef.current = result.taskId
    lastTaskIdRef.current = result.taskId
  }

  const handleCancel = (): void => {
    if (taskIdRef.current) {
      window.api.cancelDownload(taskIdRef.current)
    }
  }

  const handleReset = (): void => {
    taskIdRef.current = null
    setStatus('idle')
    setProgress(0)
    setSpeed('')
    setEta('')
    setUrl('')
    setMeta(null)
    setMetaError(null)
    setDownloadError(null)
    setCompleted(null)
  }

  const handleChangeDir = async (): Promise<void> => {
    const chosen = await window.api.chooseOutputDir()
    if (chosen) setOutputDir(chosen)
  }

  const handleRemoveHistory = async (id: string, deleteFile: boolean): Promise<void> => {
    const next = await window.api.removeHistory(id, deleteFile)
    setHistory(next)
  }

  const handleClearHistory = async (): Promise<void> => {
    if (confirm(t.clearHistoryConfirm)) {
      const next = await window.api.clearHistory()
      setHistory(next)
    }
  }

  const handleCheckTempo = async (filePath: string): Promise<void> => {
    const result = await window.api.checkTempo(filePath)
    if (result.ok) {
      setHistory((prev) =>
        prev.map((h) =>
          h.filePath === filePath
            ? { ...h, bpm: result.data.bpm, bpmAlternatives: result.data.alternatives }
            : h
        )
      )
      // Update completed card if it matches
      setCompleted((prev) =>
        prev && prev.filePath === filePath
          ? { ...prev, bpm: result.data.bpm, bpmAlternatives: result.data.alternatives }
          : prev
      )
    } else {
      alert(fmtAnalysisError(result.code))
    }
  }

  const handleCheckKey = async (filePath: string): Promise<void> => {
    const result = await window.api.checkKey(filePath)
    if (result.ok) {
      setHistory((prev) =>
        prev.map((h) =>
          h.filePath === filePath
            ? { ...h, key: result.data.label, camelot: result.data.camelot }
            : h
        )
      )
      // Update completed card if it matches
      setCompleted((prev) =>
        prev && prev.filePath === filePath
          ? { ...prev, key: result.data.label, camelot: result.data.camelot }
          : prev
      )
    } else {
      alert(fmtAnalysisError(result.code))
    }
  }

  const completedIcon = completed
    ? history.find((h) => h.filePath === completed.filePath)?.thumbnailLocal
    : undefined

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

        {status === 'fetching' && <div className="meta-loading">{t.fetchingMeta}</div>}

        {metaError && status === 'idle' && <div className="meta-error">{metaError}</div>}

        {meta && status !== 'fetching' && <VideoCard meta={meta} />}

        <FormatSelector
          value={format}
          quality={quality}
          disabled={busy}
          onChange={setFormat}
          onQualityChange={setQuality}
        />

        <DownloadButton
          status={status}
          progress={progress}
          speed={speed}
          eta={eta}
          canStart={isValid && !!meta && status === 'idle'}
          onStart={handleStart}
          onCancel={handleCancel}
          onReset={handleReset}
        />

        {downloadError && <div className="meta-error">{downloadError}</div>}

        {completed && status === 'done' && (
          <CompletedCard
            fileName={completed.fileName}
            filePath={completed.filePath}
            iconPath={completedIcon || undefined}
            format={completed.format}
            size={completed.size}
            bpm={completed.bpm}
            bpmAlternatives={completed.bpmAlternatives}
            key={completed.key}
            camelot={completed.camelot}
            analyzing={false}
            onShowInFolder={() => window.api.showInFolder(completed.filePath)}
            onCheckTempo={() => handleCheckTempo(completed.filePath)}
            onCheckKey={() => handleCheckKey(completed.filePath)}
          />
        )}
      </main>

      <OutputDirBar
        dir={outputDir}
        disabled={busy}
        onChange={handleChangeDir}
        onOpen={() => window.api.openOutputDir()}
      />

      <HistoryPanel
        items={history}
        onRemove={handleRemoveHistory}
        onShowInFolder={(path) => window.api.showInFolder(path)}
        onClear={handleClearHistory}
        onCheckTempo={handleCheckTempo}
        onCheckKey={handleCheckKey}
      />
    </div>
  )
}

export default App