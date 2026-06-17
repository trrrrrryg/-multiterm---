import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AiModelProfile, AiPanelState, AiSendRequest, AiStreamDelta, AiStreamDone, AiStreamError, AppMenuAction, AppSettings, BackgroundItem, CommandLibraryData, MonitorSettings, MonitorSnapshot, MultiTermApi, PersistedLayout, TerminalCreateOptions } from '../shared/types'

const api: MultiTermApi = {
  terminal: {
    list: () => ipcRenderer.invoke('terminal:list'),
    create: (options?: TerminalCreateOptions) => ipcRenderer.invoke('terminal:create', options),
    write: (id: string, data: string) => ipcRenderer.invoke('terminal:write', id, data),
    resize: (id: string, cols: number, rows: number) => ipcRenderer.invoke('terminal:resize', id, cols, rows),
    rename: (id: string, title: string) => ipcRenderer.invoke('terminal:rename', id, title),
    close: (id: string) => ipcRenderer.invoke('terminal:close', id),
    onData: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: { id: string; data: string }) => callback(payload)
      ipcRenderer.on('terminal:data', listener)
      return () => ipcRenderer.removeListener('terminal:data', listener)
    },
    onExit: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: { id: string; exitCode?: number; signal?: number }) => callback(payload)
      ipcRenderer.on('terminal:exit', listener)
      return () => ipcRenderer.removeListener('terminal:exit', listener)
    }
  },
  storage: {
    getCommands: () => ipcRenderer.invoke('storage:getCommands'),
    saveCommands: (data: CommandLibraryData) => ipcRenderer.invoke('storage:saveCommands', data),
    getSettings: () => ipcRenderer.invoke('storage:getSettings'),
    saveSettings: (settings: Partial<AppSettings>) => ipcRenderer.invoke('storage:saveSettings', settings),
    getLayout: () => ipcRenderer.invoke('storage:getLayout'),
    saveLayout: (layout: PersistedLayout) => ipcRenderer.invoke('storage:saveLayout', layout)
  },
  system: {
    selectDirectory: () => ipcRenderer.invoke('system:selectDirectory'),
    setTheme: (theme: AppSettings['theme']) => ipcRenderer.invoke('system:setTheme', theme),
    invokeMenuAction: (action: AppMenuAction) => ipcRenderer.invoke('system:invokeMenuAction', action),
    getClipboardText: () => ipcRenderer.invoke('system:getClipboardText'),
    getClipboardFilePaths: () => ipcRenderer.invoke('system:getClipboardFilePaths'),
    getClipboardImagePath: () => ipcRenderer.invoke('system:getClipboardImagePath'),
    getPathForFile: (file: File) => webUtils.getPathForFile(file)
  },
  monitor: {
    getSettings: () => ipcRenderer.invoke('monitor:getSettings'),
    saveSettings: (settings: Partial<MonitorSettings>) => ipcRenderer.invoke('monitor:saveSettings', settings),
    getSnapshot: (terminalId?: string) => ipcRenderer.invoke('monitor:getSnapshot', terminalId),
    refresh: (terminalId?: string) => ipcRenderer.invoke('monitor:refresh', terminalId),
    testSettings: (settings: MonitorSettings) => ipcRenderer.invoke('monitor:testSettings', settings),
    onSnapshot: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: MonitorSnapshot) => callback(payload)
      ipcRenderer.on('monitor:snapshot', listener)
      return () => ipcRenderer.removeListener('monitor:snapshot', listener)
    },
    onError: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: { message: string }) => callback(payload)
      ipcRenderer.on('monitor:error', listener)
      return () => ipcRenderer.removeListener('monitor:error', listener)
    }
  },
  ai: {
    getSettings: () => ipcRenderer.invoke('ai:getSettings'),
    savePanelState: (panel: AiPanelState) => ipcRenderer.invoke('ai:savePanelState', panel),
    saveActiveConversation: (id?: string) => ipcRenderer.invoke('ai:saveActiveConversation', id),
    saveProfile: (profile: Partial<AiModelProfile> & Pick<AiModelProfile, 'name' | 'baseUrl' | 'apiKey' | 'model'>) => ipcRenderer.invoke('ai:saveProfile', profile),
    deleteProfile: (id: string) => ipcRenderer.invoke('ai:deleteProfile', id),
    applyProfile: (id: string) => ipcRenderer.invoke('ai:applyProfile', id),
    testProfile: (profile: Pick<AiModelProfile, 'baseUrl' | 'apiKey' | 'model'>) => ipcRenderer.invoke('ai:testProfile', profile),
    listConversations: () => ipcRenderer.invoke('ai:listConversations'),
    getConversation: (id: string) => ipcRenderer.invoke('ai:getConversation', id),
    newConversation: () => ipcRenderer.invoke('ai:newConversation'),
    deleteConversation: (id: string) => ipcRenderer.invoke('ai:deleteConversation', id),
    sendMessage: (request: AiSendRequest) => ipcRenderer.invoke('ai:sendMessage', request),
    abort: (requestId: string) => ipcRenderer.invoke('ai:abort', requestId),
    onDelta: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: AiStreamDelta) => callback(payload)
      ipcRenderer.on('ai:stream-delta', listener)
      return () => ipcRenderer.removeListener('ai:stream-delta', listener)
    },
    onDone: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: AiStreamDone) => callback(payload)
      ipcRenderer.on('ai:stream-done', listener)
      return () => ipcRenderer.removeListener('ai:stream-done', listener)
    },
    onError: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: AiStreamError) => callback(payload)
      ipcRenderer.on('ai:stream-error', listener)
      return () => ipcRenderer.removeListener('ai:stream-error', listener)
    }
  },
  platform: process.platform,
  background: {
    list: () => ipcRenderer.invoke('background:list'),
    add: () => ipcRenderer.invoke('background:add'),
    remove: (id: string) => ipcRenderer.invoke('background:remove', id),
    getActiveId: () => ipcRenderer.invoke('background:getActiveId'),
    setActiveId: (id?: string) => ipcRenderer.invoke('background:setActiveId', id),
    loadImage: (filePath: string) => ipcRenderer.invoke('background:loadImage', filePath)
  }
}

contextBridge.exposeInMainWorld('multiterm', api)
