import { existsSync } from 'fs'
import { join } from 'path'

// Characters Windows does not allow in file names
const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g

export function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(INVALID_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')

  const safe = cleaned.length > 0 ? cleaned : 'download'
  return safe.slice(0, 120)
}

// Returns a base name (no extension) that does not collide with an existing file
export function buildUniqueBaseName(dir: string, baseName: string, ext: string): string {
  let candidate = baseName
  let counter = 2

  while (existsSync(join(dir, `${candidate}.${ext}`))) {
    candidate = `${baseName} (${counter})`
    counter += 1
  }
  return candidate
}