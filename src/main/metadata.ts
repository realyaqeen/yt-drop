import { spawn } from 'child_process'
import { getBinPath } from './paths'

export interface VideoMeta {
  id: string
  title: string
  thumbnail: string
  duration: number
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

    const args = [
      '--dump-json',
      '--no-playlist',
      '--socket-timeout',
      '15',
      '--no-warnings',
      url
    ]

    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = (result: MetaResult | MetaError): void => {
      if (settled) return
      settled = true
      resolve(result)
    }

    const proc = spawn(ytdlp, args, {
      windowsHide: true
    })

    proc.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8')
    })

    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8')
    })

    proc.on('error', (error) => {
      finish({
        ok: false,
        error: `yt-dlp not found: ${error.message}`
      })
    })

    proc.on('close', (code) => {
      if (settled) return

      if (code !== 0 || !stdout.trim()) {
        const usefulLine =
          stderr
            .split(/\r?\n/)
            .find((line) => line.toLowerCase().includes('error')) ??
          'Failed to fetch video info'

        finish({
          ok: false,
          error: usefulLine.replace(/^\s*ERROR:\s*/i, '')
        })
        return
      }

      try {
        const json = JSON.parse(stdout) as Record<string, unknown>

        finish({
          ok: true,
          data: {
            id: typeof json.id === 'string' ? json.id : '',
            title: typeof json.title === 'string' ? json.title : 'Unknown title',
            thumbnail: typeof json.thumbnail === 'string' ? json.thumbnail : '',
            duration: typeof json.duration === 'number' ? json.duration : 0,
            uploader: typeof json.uploader === 'string' ? json.uploader : ''
          }
        })
      } catch {
        finish({
          ok: false,
          error: 'Could not parse video metadata'
        })
      }
    })
  })
}