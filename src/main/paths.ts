import { join } from 'path'
import { existsSync } from 'fs'
import { app } from 'electron'

export type BinaryName = 'yt-dlp.exe' | 'ffmpeg.exe'

// In development the binaries live in <project>/resources/bin
// In a packaged app they are copied next to the app via electron-builder extraResources
export function getBinPath(name: BinaryName): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin', name)
  }
  return join(app.getAppPath(), 'resources', 'bin', name)
}

export function binaryExists(name: BinaryName): boolean {
  return existsSync(getBinPath(name))
}

export function getDefaultOutputDir(): string {
  return join(app.getPath('downloads'), 'YT DROP')
}