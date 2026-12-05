import { app, net } from 'electron'
import { existsSync, mkdirSync, writeFile } from 'fs'
import { join } from 'path'

function getCacheDir(): string {
  const dir = join(app.getPath('userData'), 'thumbnails')

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }

  return dir
}

export function getCachedThumbPath(videoId: string): string {
  return join(getCacheDir(), `${videoId}.jpg`)
}

// Downloads the thumbnail to a local file.
// Returns the local path, or an empty string if caching fails.
export function cacheThumbnail(videoId: string, url: string): Promise<string> {
  return new Promise((resolve) => {
    if (!videoId || !url) {
      resolve('')
      return
    }

    const outputPath = getCachedThumbPath(videoId)

    if (existsSync(outputPath)) {
      resolve(outputPath)
      return
    }

    try {
      const request = net.request({
        method: 'GET',
        url
      })

      request.on('response', (response) => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
  resolve('')
  return
}

        const chunks: Buffer[] = []

        response.on('data', (chunk: Buffer | Uint8Array) => {
          chunks.push(Buffer.from(chunk))
        })

        response.on('end', () => {
          if (chunks.length === 0) {
            resolve('')
            return
          }

          const imageData = Buffer.concat(chunks)

          writeFile(outputPath, imageData, (error) => {
            if (error) {
              resolve('')
              return
            }

            resolve(outputPath)
          })
        })

        response.on('error', () => {
          resolve('')
        })
      })

      request.on('error', () => {
        resolve('')
      })

      request.end()
    } catch {
      resolve('')
    }
  })
}