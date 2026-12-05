import { contextBridge, ipcRenderer } from 'electron'

// The safe API exposed to the React side.
// We will add download, convert, history, and drag functions here later.
const api = {
  ping: (): Promise<string> => ipcRenderer.invoke('app:ping')
}

try {
  contextBridge.exposeInMainWorld('api', api)
} catch (error) {
  console.error('Failed to expose preload API:', error)
}

export type Api = typeof api