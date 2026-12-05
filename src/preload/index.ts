import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import type {
  DownloadEvent,
  HistoryItem,
  StartDownloadRequest,
  StartDownloadResult,
  VideoMeta,
  TempoResult,
  KeyResult,
  AnalysisErrorCode
} from '@shared/types'

const api = {
  ping: (): Promise<string> => ipcRenderer.invoke('app:ping'),

  readClipboard: (): Promise<string> => ipcRenderer.invoke('clipboard:readText'),

  fetchMeta: (url: string): Promise<{ ok: boolean; data?: VideoMeta; error?: string }> =>
    ipcRenderer.invoke('meta:fetch', url),

  startDownload: (req: StartDownloadRequest): Promise<StartDownloadResult> =>
    ipcRenderer.invoke('download:start', req),

  cancelDownload: (taskId: string): Promise<boolean> =>
    ipcRenderer.invoke('download:cancel', taskId),

  getOutputDir: (): Promise<string> => ipcRenderer.invoke('settings:getOutputDir'),

  chooseOutputDir: (): Promise<string | null> => ipcRenderer.invoke('settings:chooseOutputDir'),

  showInFolder: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('file:showInFolder', filePath),

  openOutputDir: (): Promise<boolean> => ipcRenderer.invoke('file:openOutputDir'),

  // History
  listHistory: (): Promise<HistoryItem[]> => ipcRenderer.invoke('history:list'),

  removeHistory: (id: string, deleteFile = false): Promise<HistoryItem[]> =>
    ipcRenderer.invoke('history:remove', id, deleteFile),

  clearHistory: (): Promise<HistoryItem[]> => ipcRenderer.invoke('history:clear'),

  // Analysis
  checkTempo: (filePath: string): Promise<{ ok: true; data: TempoResult } | { ok: false; code: AnalysisErrorCode }> =>
    ipcRenderer.invoke('analysis:tempo', filePath),

  checkKey: (filePath: string): Promise<{ ok: true; data: KeyResult } | { ok: false; code: AnalysisErrorCode }> =>
    ipcRenderer.invoke('analysis:key', filePath),

  // Native drag (one-way message, no response needed)
  startDrag: (filePath: string, iconPath?: string): void => {
    ipcRenderer.send('drag:start', { filePath, iconPath })
  },

  // Subscribe to live download events. Returns an unsubscribe function.
  onDownloadEvent: (callback: (event: DownloadEvent) => void): (() => void) => {
    const listener = (_e: IpcRendererEvent, data: DownloadEvent): void => callback(data)
    ipcRenderer.on('download:event', listener)
    return () => {
      ipcRenderer.removeListener('download:event', listener)
    }
  }
}

try {
  contextBridge.exposeInMainWorld('api', api)
} catch (error) {
  console.error('Failed to expose preload API:', error)
}

export type Api = typeof api