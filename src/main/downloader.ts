import { spawn, ChildProcess } from 'child_process'
import { randomUUID } from 'crypto'
import { statSync } from 'fs'
import { BrowserWindow } from 'electron'
import { getBinPath, binaryExists } from './paths'
import { getOutputDir } from './settings'
import { sanitizeFileName, buildUniqueBaseName } from './fileManager'
import { addHistory, updateAnalysis } from './history'
import { analyzeAudio } from './analyzer'
import { cacheThumbnail } from './thumbnailCache'
import type {
  DownloadEvent,
  ErrorCode,
  Mp4Quality,
  OutputFormat,
  StartDownloadRequest,
  StartDownloadResult
} from '@shared/types'

interface ActiveTask {
  proc: ChildProcess
  key: string
  cancelled: boolean
}

const tasks = new Map<string, ActiveTask>()
const activeKeys = new Set<string>()

const PROGRESS_PREFIX = 'YTD_PROGRESS|'
const FINALPATH_PREFIX = 'YTD_FINALPATH|'

// Only accept well formed YouTube URLs. Mirrors the renderer check.
const YT_PATTERN =
  /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[&?#].*)?$/

function send(event: DownloadEvent): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send('download:event', event)
    }
  }
}

function formatArgs(format: OutputFormat, quality?: Mp4Quality): string[] {
  // --embed-thumbnail: embed cover art inside the file (ID3 for MP3, atom for MP4)
  // --embed-metadata: title, artist, upload date
  // --convert-thumbnails jpg: FL Studio and most players expect JPG inside the tag
  // WAV does not support embedded cover art, so it is skipped there.
  switch (format) {
    case 'mp3':
      return [
        '-f', 'bestaudio/best',
        '-x',
        '--audio-format', 'mp3',
        '--audio-quality', '0',
        '--embed-thumbnail',
        '--embed-metadata',
        '--convert-thumbnails', 'jpg'
      ]
    case 'wav':
      return [
        '-f', 'bestaudio/best',
        '-x',
        '--audio-format', 'wav',
        '--embed-metadata'
      ]
    case 'mp4':
      // Cap the video height at the chosen quality. 'best' keeps the highest.
      // The height filter applies only to the video stream; the audio stream is chosen separately.
      const heightFilter = quality && quality !== 'best' ? `[height<=${quality}]` : ''
      const videoSelector = heightFilter
        ? `bv*[ext=mp4]${heightFilter}+ba[ext=m4a]/b[ext=mp4]${heightFilter}/bv*${heightFilter}+ba/b`
        : 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b'
      return [
        '-f', videoSelector,
        '--merge-output-format', 'mp4',
        '--embed-thumbnail',
        '--embed-metadata'
      ]
  }
}

function classifyError(output: string): ErrorCode {
  const s = output.toLowerCase()

  if (s.includes('enospc') || s.includes('no space left') || s.includes('not enough space')) {
    return 'DISK_SPACE'
  }
  if (s.includes('eacces') || s.includes('permission denied') || s.includes('access is denied')) {
    return 'PERMISSION'
  }
  if (s.includes('ffmpeg') && (s.includes('not found') || s.includes('unable to locate'))) {
    return 'FFMPEG_MISSING'
  }
  if (
    s.includes('private video') ||
    s.includes('members-only') ||
    s.includes('sign in') ||
    s.includes('video unavailable') ||
    s.includes('has been removed') ||
    s.includes('age-restricted')
  ) {
    return 'UNAVAILABLE'
  }
  if (
    s.includes('urlopen error') ||
    s.includes('getaddrinfo') ||
    s.includes('timed out') ||
    s.includes('connection reset') ||
    s.includes('temporary failure') ||
    s.includes('unable to download webpage')
  ) {
    return 'NETWORK'
  }
  if (s.includes('postprocessing') || s.includes('conversion failed')) {
    return 'CONVERSION'
  }
  return 'UNKNOWN'
}

// yt-dlp prints a line like: YTD_PROGRESS|123456|999999|NA|450000|12
function parseProgressLine(line: string): { percent: number; speed: string; eta: string } | null {
  if (!line.startsWith(PROGRESS_PREFIX)) return null

  const parts = line.slice(PROGRESS_PREFIX.length).split('|')
  const downloaded = Number(parts[0])
  const total = Number(parts[1])
  const estimate = Number(parts[2])
  const speedBytes = Number(parts[3])
  const etaSeconds = Number(parts[4])

  const totalBytes = Number.isFinite(total) && total > 0 ? total : estimate
  if (!Number.isFinite(downloaded) || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    return null
  }

  const percent = Math.min(100, Math.max(0, (downloaded / totalBytes) * 100))
  const speed = Number.isFinite(speedBytes) && speedBytes > 0
    ? `${(speedBytes / 1024 / 1024).toFixed(1)} MB/s`
    : ''
  const eta = Number.isFinite(etaSeconds) && etaSeconds > 0
    ? `${Math.floor(etaSeconds / 60)}:${String(Math.round(etaSeconds % 60)).padStart(2, '0')}`
    : ''

  return { percent, speed, eta }
}

export function startDownload(req: StartDownloadRequest): StartDownloadResult {
  const url = (req.url ?? '').trim()

  if (!YT_PATTERN.test(url)) {
    return { ok: false, code: 'INVALID_URL' }
  }
  if (!['mp3', 'wav', 'mp4'].includes(req.format)) {
    return { ok: false, code: 'INVALID_URL' }
  }
  if (!binaryExists('yt-dlp.exe')) {
    return { ok: false, code: 'YTDLP_MISSING' }
  }
  if (!binaryExists('ffmpeg.exe')) {
    return { ok: false, code: 'FFMPEG_MISSING' }
  }

  const key = `${url}|${req.format}|${req.quality ?? 'best'}`
  if (activeKeys.has(key)) {
    return { ok: false, code: 'DUPLICATE' }
  }

  let outputDir: string
  try {
    outputDir = getOutputDir()
  } catch (err) {
    return { ok: false, code: 'PERMISSION', detail: String(err) }
  }

  const baseName = buildUniqueBaseName(
    outputDir,
    sanitizeFileName(req.title || 'download'),
    req.format
  )

  const args = [
    ...formatArgs(req.format, req.quality),
    '--no-playlist',
    '--newline',
    '--no-warnings',
    '--no-mtime',
    '--ffmpeg-location',
    getBinPath('ffmpeg.exe'),
    '--progress',
    '--no-simulate',
    '--progress-template',
    `${PROGRESS_PREFIX}%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s`,
    '--print',
    `after_move:${FINALPATH_PREFIX}%(filepath)s`,
    '-o',
    `${outputDir}\\${baseName}.%(ext)s`,
    url
  ]

  const taskId = randomUUID()
  const proc = spawn(getBinPath('yt-dlp.exe'), args, { windowsHide: true })
  const task: ActiveTask = { proc, key, cancelled: false }

  tasks.set(taskId, task)
  activeKeys.add(key)

  let finalPath = ''
  let errorOutput = ''
  let stdoutBuffer = ''
  let lastStatus: 'downloading' | 'converting' = 'downloading'

  send({ taskId, type: 'status', status: 'downloading' })

  const handleLine = (line: string): void => {
    const trimmed = line.trim()
    if (!trimmed) return

    const progress = parseProgressLine(trimmed)
    if (progress) {
      if (lastStatus !== 'downloading') {
        lastStatus = 'downloading'
        send({ taskId, type: 'status', status: 'downloading' })
      }
      send({ taskId, type: 'progress', ...progress })
      return
    }

    if (trimmed.startsWith(FINALPATH_PREFIX)) {
      finalPath = trimmed.slice(FINALPATH_PREFIX.length).trim()
      return
    }

    // Post-processing stages mean FFmpeg is converting or merging
    if (
      trimmed.startsWith('[ExtractAudio]') ||
      trimmed.startsWith('[Merger]') ||
      trimmed.startsWith('[VideoConvertor]') ||
      trimmed.startsWith('[FixupM3u8]') ||
      trimmed.startsWith('[Fixup')
    ) {
      if (lastStatus !== 'converting') {
        lastStatus = 'converting'
        send({ taskId, type: 'status', status: 'converting' })
      }
    }
  }

  proc.stdout.on('data', (chunk: Buffer) => {
    stdoutBuffer += chunk.toString('utf8')
    const lines = stdoutBuffer.split(/\r?\n/)
    stdoutBuffer = lines.pop() ?? ''
    lines.forEach(handleLine)
  })

  proc.stderr.on('data', (chunk: Buffer) => {
    const text = chunk.toString('utf8')
    errorOutput += text
    text.split(/\r?\n/).forEach(handleLine)
  })

  proc.on('error', (err) => {
    tasks.delete(taskId)
    activeKeys.delete(key)
    send({ taskId, type: 'error', code: 'YTDLP_MISSING', detail: err.message })
  })

proc.on('close', async (code) => {
        if (stdoutBuffer.trim()) handleLine(stdoutBuffer)
    tasks.delete(taskId)
    activeKeys.delete(key)

    if (task.cancelled) {
      send({ taskId, type: 'cancelled' })
      return
    }

    if (code !== 0) {
      send({ taskId, type: 'error', code: classifyError(errorOutput), detail: errorOutput.slice(-400) })
      return
    }

    if (!finalPath) {
      send({ taskId, type: 'error', code: 'OUTPUT_MISSING' })
      return
    }

    // Confirm the file is really on disk and non-empty before allowing drag
    try {
      const stats = statSync(finalPath)
      if (!stats.isFile() || stats.size === 0) {
        send({ taskId, type: 'error', code: 'OUTPUT_MISSING' })
        return
      }
            const fileName = finalPath.split('\\').pop() ?? finalPath

      // Cache the thumbnail locally (used as drag icon and history image)
      const thumbLocal = await cacheThumbnail(req.videoId, req.thumbnail)

      const historyItem = {
        id: randomUUID(),
        videoId: req.videoId,
        title: req.title,
        uploader: req.uploader,
        thumbnail: req.thumbnail,
        thumbnailLocal: thumbLocal,
        format: req.format,
        fileName,
        filePath: finalPath,
        size: stats.size,
        createdAt: new Date().toISOString(),
        bpm: null,
        key: null
      }

      addHistory(historyItem)
      send({
        taskId,
        type: 'done',
        filePath: finalPath,
        fileName,
        size: stats.size
      })

      // Analyze tempo + key in the background. This runs after the "done"
      // event so the UI shows the file immediately; results arrive via a
      // dedicated "analysis" event once analysis finishes.
      void analyzeAudio(finalPath).then((analysis) => {
        updateAnalysis(historyItem.id, analysis.bpm, analysis.key)
        send({ taskId, type: 'analysis', bpm: analysis.bpm, key: analysis.key })
      })
    } catch {
      send({ taskId, type: 'error', code: 'OUTPUT_MISSING' })
    }
  })

  return { ok: true, taskId }
}

export function cancelDownload(taskId: string): boolean {
  const task = tasks.get(taskId)
  if (!task || !task.proc.pid) return false

  task.cancelled = true

  // On Windows, kill the whole process tree so FFmpeg children stop too
  spawn('taskkill', ['/pid', String(task.proc.pid), '/f', '/t'], { windowsHide: true })
  return true
}

export function cancelAll(): void {
  for (const taskId of tasks.keys()) {
    cancelDownload(taskId)
  }
}