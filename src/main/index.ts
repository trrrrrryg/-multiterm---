import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PtyManager } from './pty-manager'
import { AiService } from './ai-service'
import { MonitorService, type MonitorTerminalTarget } from './monitor-service'
import { applyAiProfile, deleteAiConversation, deleteAiProfile, getActiveBackgroundId, getAiConversation, getAiSettings, getBackgrounds, getCommands, getLayout, getMonitorSettings, getSettings, listAiConversations, newAiConversation, pruneAiConversations, addBackground, removeBackground, saveAiActiveConversation, saveAiPanelState, saveAiProfile, saveCommands, saveLayout, saveMonitorSettings, saveSettings, setActiveBackgroundId } from './storage'
import type { AppMenuAction, AppSettings, CommandLibraryData, MonitorSettings, PersistedLayout, TerminalCreateOptions } from '../shared/types'

const manager = new PtyManager()
const aiService = new AiService()
const monitorService = new MonitorService()
let mainWindow: BrowserWindow | undefined

function buildMenu(): void {
  Menu.setApplicationMenu(null)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'MultiTerm',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = undefined
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  nativeTheme.themeSource = getSettings().theme
  pruneAiConversations()
  registerIpc()
  buildMenu()
  createWindow()
  monitorService.start((snapshot) => sendToRenderer('monitor:snapshot', snapshot))

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  monitorService.stop()
  manager.closeAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

function getLiveWindow(): BrowserWindow | undefined {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return undefined
  return mainWindow
}

function sendToRenderer(channel: string, payload: unknown): void {
  const target = getLiveWindow()
  if (!target) return
  try {
    target.webContents.send(channel, payload)
  } catch (error) {
    if (!target.isDestroyed() && !target.webContents.isDestroyed()) console.error('sendToRenderer failed', error)
  }
}

function decodeClipboardPathBuffer(buffer: Buffer, encoding: BufferEncoding): string[] {
  return buffer
    .toString(encoding)
    .split('\0')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && fs.existsSync(item))
}

function readClipboardFilePaths(): string[] {
  const paths = new Set<string>()
  for (const format of ['FileNameW', 'FileName']) {
    try {
      const buffer = clipboard.readBuffer(format)
      if (!buffer.length) continue
      const encoding: BufferEncoding = format === 'FileNameW' ? 'utf16le' : 'utf8'
      decodeClipboardPathBuffer(buffer, encoding).forEach((item) => paths.add(item))
    } catch {
      // 剪贴板没有该格式时忽略，继续尝试文本/URI 格式。
    }
  }

  const text = clipboard.readText().trim()
  if (text) {
    for (const line of text.split(/\r?\n/)) {
      const value = line.trim()
      if (!value) continue
      if (value.startsWith('file://')) {
        try {
          const filePath = decodeURIComponent(new URL(value).pathname).replace(/^\/([A-Za-z]:\/)/, '$1')
          if (fs.existsSync(filePath)) paths.add(filePath)
        } catch {
          // 忽略无法解析的 file URL。
        }
      } else if (fs.existsSync(value)) {
        paths.add(value)
      }
    }
  }

  return Array.from(paths)
}

function saveClipboardImageToTemp(): string | undefined {
  const image = clipboard.readImage()
  if (image.isEmpty()) return undefined
  const directory = path.join(os.tmpdir(), 'multiterm-clipboard')
  fs.mkdirSync(directory, { recursive: true })
  const filePath = path.join(directory, `clipboard-image-${Date.now()}.png`)
  fs.writeFileSync(filePath, image.toPNG())
  return filePath
}

function getMonitorTarget(terminalId?: string): MonitorTerminalTarget | undefined {
  if (!terminalId) return undefined
  const state = manager.getClaudeState(terminalId)
  return {
    terminalId,
    title: state.title,
    cwd: state.cwd,
    claudeRunning: state.running,
    detectedAt: state.detectedAt,
    contextPercent: state.contextPercent
  }
}

function invokeMenuAction(action: AppMenuAction): void {
  const target = getLiveWindow()
  if (!target) return
  switch (action) {
    case 'quit':
      app.quit()
      break
    case 'undo':
    case 'redo':
    case 'cut':
    case 'copy':
    case 'paste':
    case 'selectAll':
      target.webContents[action]()
      break
    case 'reload':
      target.webContents.reload()
      break
    case 'forceReload':
      target.webContents.reloadIgnoringCache()
      break
    case 'toggleDevTools':
      target.webContents.toggleDevTools()
      break
    case 'resetZoom':
      target.webContents.setZoomLevel(0)
      break
    case 'zoomIn':
      target.webContents.setZoomLevel(target.webContents.getZoomLevel() + 0.5)
      break
    case 'zoomOut':
      target.webContents.setZoomLevel(target.webContents.getZoomLevel() - 0.5)
      break
    case 'toggleFullscreen':
      target.setFullScreen(!target.isFullScreen())
      break
    case 'minimize':
      target.minimize()
      break
    case 'zoomWindow':
      target.isMaximized() ? target.unmaximize() : target.maximize()
      break
    case 'closeWindow':
      target.close()
      break
    case 'about':
      dialog.showMessageBox(target, {
        type: 'info',
        title: '关于 MultiTerm',
        message: 'MultiTerm',
        detail: '清新多终端工作台'
      }).catch(console.error)
      break
  }
}

function registerIpc(): void {
  manager.on('data', (event) => {
    sendToRenderer('terminal:data', event)
  })

  manager.on('exit', (event) => {
    sendToRenderer('terminal:exit', event)
  })

  ipcMain.handle('terminal:list', () => manager.list())
  ipcMain.handle('terminal:create', (_event, options?: TerminalCreateOptions) => manager.create(options))
  ipcMain.handle('terminal:write', (_event, id: string, data: string) => manager.write(id, data))
  ipcMain.handle('terminal:resize', (_event, id: string, cols: number, rows: number) => manager.resize(id, cols, rows))
  ipcMain.handle('terminal:rename', (_event, id: string, title: string) => manager.rename(id, title))
  ipcMain.handle('terminal:close', (_event, id: string) => manager.close(id))
  ipcMain.handle('system:selectDirectory', async () => {
    const target = getLiveWindow()
    if (!target) return undefined
    const result = await dialog.showOpenDialog(target, {
      title: '选择终端工作文件夹',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled) return undefined
    return result.filePaths[0]
  })
  ipcMain.handle('system:setTheme', (_event, theme: AppSettings['theme']) => {
    nativeTheme.themeSource = theme
  })
  ipcMain.handle('system:invokeMenuAction', (_event, action: AppMenuAction) => invokeMenuAction(action))
  ipcMain.handle('system:getClipboardText', () => clipboard.readText())
  ipcMain.handle('system:getClipboardFilePaths', () => readClipboardFilePaths())
  ipcMain.handle('system:getClipboardImagePath', () => saveClipboardImageToTemp())

  ipcMain.handle('storage:getCommands', () => getCommands())
  ipcMain.handle('storage:saveCommands', (_event, data: CommandLibraryData) => saveCommands(data))
  ipcMain.handle('storage:getSettings', () => getSettings())
  ipcMain.handle('storage:saveSettings', (_event, settings: Partial<AppSettings>) => saveSettings(settings))
  ipcMain.handle('storage:getLayout', () => getLayout())
  ipcMain.handle('storage:saveLayout', (_event, layout: PersistedLayout) => saveLayout(layout))

  ipcMain.handle('monitor:getSettings', () => getMonitorSettings())
  ipcMain.handle('monitor:saveSettings', (_event, settings: Partial<MonitorSettings>) => {
    const saved = saveMonitorSettings(settings)
    monitorService.start((snapshot) => sendToRenderer('monitor:snapshot', snapshot))
    return saved
  })
  ipcMain.handle('monitor:getSnapshot', (_event, terminalId?: string) => monitorService.getSnapshot(getMonitorTarget(terminalId)))
  ipcMain.handle('monitor:refresh', (event, terminalId?: string) => monitorService.refresh(event.sender, getMonitorTarget(terminalId)))
  ipcMain.handle('monitor:testSettings', (_event, settings: MonitorSettings) => monitorService.test(settings))

  ipcMain.handle('ai:getSettings', () => getAiSettings())
  ipcMain.handle('ai:savePanelState', (_event, panel) => saveAiPanelState(panel))
  ipcMain.handle('ai:saveActiveConversation', (_event, id?: string) => saveAiActiveConversation(id))
  ipcMain.handle('ai:saveProfile', (_event, profile) => saveAiProfile(profile))
  ipcMain.handle('ai:deleteProfile', (_event, id: string) => deleteAiProfile(id))
  ipcMain.handle('ai:applyProfile', (_event, id: string) => applyAiProfile(id))
  ipcMain.handle('ai:testProfile', (_event, profile) => aiService.testProfile(profile))
  ipcMain.handle('ai:listConversations', () => listAiConversations())
  ipcMain.handle('ai:getConversation', (_event, id: string) => getAiConversation(id))
  ipcMain.handle('ai:newConversation', () => newAiConversation())
  ipcMain.handle('ai:deleteConversation', (_event, id: string) => deleteAiConversation(id))
  ipcMain.handle('ai:sendMessage', (event, request) => aiService.sendMessage(request, event.sender))
  ipcMain.handle('ai:abort', (_event, requestId: string) => aiService.abort(requestId))

  ipcMain.handle('background:list', () => getBackgrounds())
  ipcMain.handle('background:add', async () => {
    const target = getLiveWindow()
    if (!target) return getBackgrounds()
    const result = await dialog.showOpenDialog(target, {
      title: '选择背景图片',
      filters: [
        { name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico', 'tiff', 'tif', 'avif'] }
      ],
      properties: ['openFile', 'multiSelections']
    })
    if (result.canceled || result.filePaths.length === 0) return getBackgrounds()
    for (const filePath of result.filePaths) {
      const name = path.basename(filePath)
      addBackground({ id: crypto.randomUUID(), name, filePath, createdAt: Date.now() })
    }
    return getBackgrounds()
  })
  ipcMain.handle('background:remove', (_event, id: string) => removeBackground(id))
  ipcMain.handle('background:getActiveId', () => getActiveBackgroundId())
  ipcMain.handle('background:setActiveId', (_event, id?: string) => setActiveBackgroundId(id))
  ipcMain.handle('background:loadImage', (_event, filePath: string) => {
    try {
      const data = fs.readFileSync(filePath)
      const ext = path.extname(filePath).toLowerCase()
      const mimeMap: Record<string, string> = {
        '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.gif': 'image/gif', '.bmp': 'image/bmp', '.webp': 'image/webp',
        '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.tiff': 'image/tiff',
        '.tif': 'image/tiff', '.avif': 'image/avif'
      }
      const mime = mimeMap[ext] || 'application/octet-stream'
      return `data:${mime};base64,${data.toString('base64')}`
    } catch {
      return undefined
    }
  })
}
