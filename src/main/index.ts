import { app, shell, dialog, BrowserWindow, ipcMain, clipboard, nativeImage } from 'electron'
import { join } from 'path'
import { existsSync } from 'fs'
import { fetchVideoMeta } from './metadata'
import { startDownload, cancelDownload, cancelAll } from './downloader'
import { getOutputDir, setOutputDir } from './settings'
import { listHistory, removeHistory, clearHistory, updateHistoryAnalysis } from './history'
import { analyzeTempo, analyzeKey } from './analyzer'
import type { StartDownloadRequest } from '@shared/types'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 430,
    height: 720,
    minWidth: 400,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    resizable: true,
    backgroundColor: '#0d0d0f',
    title: 'YT DROP',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  // Health check
  ipcMain.handle('app:ping', () => 'ok')

  // Clipboard
  ipcMain.handle('clipboard:readText', () => clipboard.readText())

  // Metadata
  ipcMain.handle('meta:fetch', async (_event, url: string) => {
    if (typeof url !== 'string') return { ok: false, error: 'Invalid URL' }
    return fetchVideoMeta(url)
  })

  // Download engine
  ipcMain.handle('download:start', (_event, req: StartDownloadRequest) => {
    if (!req || typeof req.url !== 'string' || typeof req.title !== 'string') {
      return { ok: false, code: 'INVALID_URL' }
    }
    return startDownload(req)
  })

  ipcMain.handle('download:cancel', (_event, taskId: string) => {
    if (typeof taskId !== 'string') return false
    return cancelDownload(taskId)
  })

  // Settings
  ipcMain.handle('settings:getOutputDir', () => getOutputDir())

  ipcMain.handle('settings:chooseOutputDir', async () => {
    if (!mainWindow) return null
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose output folder',
      defaultPath: getOutputDir(),
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return null
    setOutputDir(result.filePaths[0])
    return result.filePaths[0]
  })

  // File actions
  ipcMain.handle('file:showInFolder', (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !existsSync(filePath)) return false
    shell.showItemInFolder(filePath)
    return true
  })

  ipcMain.handle('file:openOutputDir', () => {
    shell.openPath(getOutputDir())
    return true
  })

  // History
  ipcMain.handle('history:list', () => listHistory())

  ipcMain.handle('history:remove', (_event, id: string, deleteFile: boolean) => {
    if (typeof id !== 'string') return []
    return removeHistory(id, Boolean(deleteFile))
  })

  ipcMain.handle('history:clear', () => clearHistory())

  // Analysis: tempo (BPM)
  ipcMain.handle('analysis:tempo', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !existsSync(filePath)) {
      return { ok: false, code: 'FILE_NOT_FOUND' as const }
    }
    const ext = filePath.toLowerCase().split('.').pop()
    if (!['mp3', 'wav', 'mp4', 'm4a', 'flac', 'ogg'].includes(ext || '')) {
      return { ok: false, code: 'UNSUPPORTED_FORMAT' as const }
    }
    const result = await analyzeTempo(filePath)
    if (result.ok) {
      // Persist to history
      updateHistoryAnalysis(filePath, {
        bpm: result.data.bpm,
        bpmAlternatives: result.data.alternatives
      })
    }
    return result
  })

  // Analysis: key
  ipcMain.handle('analysis:key', async (_event, filePath: string) => {
    if (typeof filePath !== 'string' || !existsSync(filePath)) {
      return { ok: false, code: 'FILE_NOT_FOUND' as const }
    }
    const ext = filePath.toLowerCase().split('.').pop()
    if (!['mp3', 'wav', 'mp4', 'm4a', 'flac', 'ogg'].includes(ext || '')) {
      return { ok: false, code: 'UNSUPPORTED_FORMAT' as const }
    }
    const result = await analyzeKey(filePath)
    if (result.ok) {
      // Persist to history
      updateHistoryAnalysis(filePath, {
        key: result.data.label,
        camelot: result.data.camelot
      })
    }
    return result
  })

  // Native drag-and-drop: starts a real OS drag so FL Studio accepts the drop
  ipcMain.on('drag:start', (event, payload: { filePath: string; iconPath?: string }) => {
    if (!payload || typeof payload.filePath !== 'string') return
    if (!existsSync(payload.filePath)) return

    let icon =
      payload.iconPath && existsSync(payload.iconPath)
        ? nativeImage.createFromPath(payload.iconPath)
        : nativeImage.createEmpty()

    if (icon.isEmpty()) {
      // Electron requires a non-empty icon; use a tiny transparent placeholder
      icon = nativeImage.createFromDataURL(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
      )
    } else {
      // Keep the drag ghost small
      icon = icon.resize({ width: 64, quality: 'good' })
    }

    try {
      event.sender.startDrag({ file: payload.filePath, icon })
    } catch (err) {
      console.error('startDrag failed:', err)
    }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Make sure no yt-dlp/FFmpeg process is left running
app.on('before-quit', () => {
  cancelAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})