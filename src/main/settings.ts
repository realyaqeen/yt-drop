import Store from 'electron-store'
import { existsSync, mkdirSync } from 'fs'
import { getDefaultOutputDir } from './paths'

interface SettingsSchema {
  outputDir: string
}

const store = new Store<SettingsSchema>({
  name: 'settings',
  defaults: { outputDir: '' }
})

export function getOutputDir(): string {
  const saved = store.get('outputDir')
  const dir = saved && saved.trim().length > 0 ? saved : getDefaultOutputDir()

  // Make sure the folder exists before any download starts
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function setOutputDir(dir: string): void {
  store.set('outputDir', dir)
}