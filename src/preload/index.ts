import { contextBridge, ipcRenderer } from 'electron'

// The safe API exposed to the React side.
// Download, history, and drag functions will be added in later phases.
const api = {
  ping: (): Promise<string> => ipcRenderer.invoke('app:ping'),
  readClipboard: (): Promise<string> => ipcRenderer.invoke('clipboard:readText')
}

try {
  contextBridge.exposeInMainWorld('api', api)
} catch (error) {
  console.error('Failed to expose preload API:', error)
}

export type Api = typeof api