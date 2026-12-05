import { app, shell, BrowserWindow, ipcMain, clipboard } from 'electron'
import { join } from 'path'
import { fetchVideoMeta } from './metadata'

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 420,
    height: 680,
    minWidth: 380,
    minHeight: 580,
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
    mainWindow.show()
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

  // Read clipboard text safely
  ipcMain.handle('clipboard:readText', () => clipboard.readText())

  // Fetch video metadata without downloading
  ipcMain.handle('meta:fetch', async (_event, url: string) => {
    return fetchVideoMeta(url)
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})