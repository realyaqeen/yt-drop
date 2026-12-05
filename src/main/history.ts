import Store from 'electron-store'
import { existsSync, unlinkSync } from 'fs'
import type { HistoryItem } from '@shared/types'

interface HistorySchema {
  items: HistoryItem[]
}

const store = new Store<HistorySchema>({
  name: 'history',
  defaults: { items: [] }
})

const MAX_ITEMS = 100

export function listHistory(): HistoryItem[] {
  return store.get('items')
}

export function addHistory(item: HistoryItem): HistoryItem[] {
  const current = store.get('items')
  // Remove any existing entry for the same file path (replace instead of duplicate)
  const filtered = current.filter((i) => i.filePath !== item.filePath)
  const next = [item, ...filtered].slice(0, MAX_ITEMS)
  store.set('items', next)
  return next
}

export function removeHistory(id: string, deleteFile: boolean): HistoryItem[] {
  const current = store.get('items')
  const target = current.find((i) => i.id === id)

  if (deleteFile && target && existsSync(target.filePath)) {
    try {
      unlinkSync(target.filePath)
    } catch {
      // Ignore delete errors; the entry is still removed from history
    }
  }

  const next = current.filter((i) => i.id !== id)
  store.set('items', next)
  return next
}

export function clearHistory(): HistoryItem[] {
  store.set('items', [])
  return []
}