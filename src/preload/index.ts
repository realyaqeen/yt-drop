import { contextBridge, ipcRenderer } from 'electron'

const api = {
  ping: (): Promise<string> =>
    ipcRenderer.invoke('app:ping'),

  readClipboard: (): Promise<string> =>
    ipcRenderer.invoke('clipboard:readText'),

  fetchMeta: (url: string): Promise<{
    ok: boolean
    data?: {
      id: string
      title: string
      thumbnail: string
      duration: number
      uploader: string
    }
    error?: string
  }> => ipcRenderer.invoke('meta:fetch', url)
}

try {
  contextBridge.exposeInMainWorld('api', api)
} catch (error) {
  console.error('Failed to expose preload API:', error)
}

export type Api = typeof api