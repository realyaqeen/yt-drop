import { spawn } from 'child_process'
import { getBinPath } from './paths'

export interface VideoMeta {
  id: string
  title: string
  thumbnail: string
  duration: number
  uploader: string
}

// Locate yt-dlp.exe: next to the binary in production, in resources/bin in dev
function getYtDlpPath(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin', 'yt-dlp.exe')
  }
  return join(app.getAppPath(), 'resources', 'bin', 'yt-dlp.exe')
}

export interface VideoMeta {
  id: string
  title: string
  thumbnail: string
  duration: number // seconds
  uploader: string
}

export interface MetaResult {
  ok: true
  data: VideoMeta
}

export interface MetaError {
  ok: false
  error: string
}

export function fetchVideoMeta(url: string): Promise<MetaResult | MetaError> {
  return new Promise((resolve) => {
    const ytdlp = getBinPath('yt-dlp.exe')
    
    // --dump-json: print metadata as JSON without downloading anything
    // --no-playlist: treat playlist URLs as single video
    // --socket-timeout 15: abort if network is slow
    const args = [
      '--dump-json',
      '--no-playlist',
      '--socket-timeout', '15',
      '--no-warnings',
      url
    ]

    let stdout = ''
    let stderr = ''

    const proc = spawn(ytdlp, args)

    proc.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
    })

    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })

    proc.on('error', (err) => {
      resolve({ ok: false, error: `yt-dlp not found: ${err.message}` })
    })

    proc.on('close', (code) => {
      if (code !== 0 || !stdout.trim()) {
        // Extract the most useful line from stderr
        const msg = stderr.split('\n').find((l) => l.includes('ERROR')) ?? 'Failed to fetch video info'
        resolve({ ok: false, error: msg.replace(/^\s*ERROR:\s*/i, '') })
        return
      }

      try {
        const json = JSON.parse(stdout)
        resolve({
          ok: true,
          data: {
            id: json.id ?? '',
            title: json.title ?? 'Unknown title',
            thumbnail: json.thumbnail ?? '',
            duration: json.duration ?? 0,
            uploader: json.uploader ?? ''
          }
        })
      } catch {
        resolve({ ok: false, error: 'Could not parse video metadata' })
      }
    })
  })
}