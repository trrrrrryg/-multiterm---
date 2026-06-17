export type TerminalStatus = 'idle' | 'running' | 'unread' | 'error'

export interface TerminalSession {
  id: string
  title: string
  cwd: string
  status: TerminalStatus
  createdAt: number
}

export type LayoutMode = 'single' | 'tile'
export type Language = 'zh-CN' | 'en-US'

export interface CommandItem {
  id: string
  title: string
  content: string
  description?: string
  groupId: string
}

export interface CommandGroup {
  id: string
  name: string
  parentId?: string
}

export interface CommandLibraryData {
  groups: CommandGroup[]
  commands: CommandItem[]
}

export interface AppSettings {
  layoutMode: LayoutMode
  restoreSessions: boolean
  theme: 'dark' | 'light'
  language: Language
  activeBackgroundId?: string
}

export interface BackgroundItem {
  id: string
  name: string
  filePath: string
  createdAt: number
}

export interface PersistedLayout {
  sessions: Array<Pick<TerminalSession, 'id' | 'title' | 'cwd'>>
  activeTerminalId?: string
  layoutMode: LayoutMode
}

export type AiRole = 'user' | 'assistant'

export interface AiModelProfile {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  model: string
  createdAt: number
  updatedAt: number
}

export interface AiPanelState {
  collapsed: boolean
  width: number
}

export interface AiSettings {
  profiles: AiModelProfile[]
  activeProfileId?: string
  panel: AiPanelState
  activeConversationId?: string
}

export interface AiMessage {
  id: string
  role: AiRole
  content: string
  createdAt: number
}

export interface AiConversation {
  id: string
  title: string
  messages: AiMessage[]
  createdAt: number
  updatedAt: number
}

export interface AiSendRequest {
  conversationId?: string
  profileId?: string
  content: string
}

export interface AiSendStarted {
  requestId: string
  conversationId: string
  userMessage: AiMessage
  blocked: boolean
}

export interface AiStreamDelta {
  requestId: string
  conversationId: string
  delta: string
}

export interface AiStreamDone {
  requestId: string
  conversationId: string
  assistantMessage: AiMessage
}

export interface AiStreamError {
  requestId: string
  conversationId?: string
  message: string
}

export interface AiProfileTestResult {
  ok: boolean
  message: string
}

export interface MonitorQueryRequestConfig {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
}

export interface MonitorBalanceResult {
  isValid: boolean
  invalidMessage?: string
  remaining?: number | string
  unit?: string
  planName?: string
  total?: number | string
  used?: number | string
  extra?: Record<string, unknown>
}

export interface MonitorSnapshot {
  terminal?: {
    terminalId?: string
    title?: string
    claudeRunning: boolean
    message?: string
    transcriptPath?: string
  }
  contextUsage?: {
    percent: number
    usedTokens?: number
    maxTokens?: number
    source: string
    updatedAt: number
  }
  todayTokens?: {
    inputTokens?: number
    outputTokens?: number
    totalTokens: number
    source: string
    date: string
  }
  balance?: MonitorBalanceResult & {
    source: string
    updatedAt: number
  }
  mimoBalance?: {
    remaining?: number | string
    unit?: string
    totalCredits?: number | string
    usedCredits?: number | string
    isValid: boolean
    invalidMessage?: string
    source: string
    updatedAt: number
  }
}

export interface MonitorSettings {
  enabled: boolean
  collapsed: boolean
  baseUrl: string
  apiKey: string
  timeoutMs: number
  intervalMinutes: number
  contextTotalTokens: number
  templateCode: string
  snapshot?: MonitorSnapshot
  mimoEnabled: boolean
  mimoBaseUrl: string
  mimoApiKey: string
}

export interface TerminalCreateOptions {
  cwd?: string
  title?: string
  cols?: number
  rows?: number
}

export interface TerminalApi {
  list(): Promise<TerminalSession[]>
  create(options?: TerminalCreateOptions): Promise<TerminalSession>
  write(id: string, data: string): Promise<void>
  resize(id: string, cols: number, rows: number): Promise<void>
  rename(id: string, title: string): Promise<TerminalSession | undefined>
  close(id: string): Promise<void>
  onData(callback: (event: { id: string; data: string }) => void): () => void
  onExit(callback: (event: { id: string; exitCode?: number; signal?: number }) => void): () => void
}

export interface StorageApi {
  getCommands(): Promise<CommandLibraryData>
  saveCommands(data: CommandLibraryData): Promise<CommandLibraryData>
  getSettings(): Promise<AppSettings>
  saveSettings(settings: Partial<AppSettings>): Promise<AppSettings>
  getLayout(): Promise<PersistedLayout | undefined>
  saveLayout(layout: PersistedLayout): Promise<PersistedLayout>
}

export type AppMenuAction =
  | 'quit'
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'selectAll'
  | 'reload'
  | 'forceReload'
  | 'toggleDevTools'
  | 'resetZoom'
  | 'zoomIn'
  | 'zoomOut'
  | 'toggleFullscreen'
  | 'minimize'
  | 'zoomWindow'
  | 'closeWindow'
  | 'about'

export interface SystemApi {
  selectDirectory(): Promise<string | undefined>
  setTheme(theme: AppSettings['theme']): Promise<void>
  invokeMenuAction(action: AppMenuAction): Promise<void>
  getClipboardText(): Promise<string>
  getClipboardFilePaths(): Promise<string[]>
  getClipboardImagePath(): Promise<string | undefined>
  getPathForFile(file: File): string
}

export interface MonitorApi {
  getSettings(): Promise<MonitorSettings>
  saveSettings(settings: Partial<MonitorSettings>): Promise<MonitorSettings>
  getSnapshot(terminalId?: string): Promise<MonitorSnapshot>
  refresh(terminalId?: string): Promise<MonitorSnapshot>
  testSettings(settings: MonitorSettings): Promise<MonitorSnapshot>
  onSnapshot(callback: (snapshot: MonitorSnapshot) => void): () => void
  onError(callback: (event: { message: string }) => void): () => void
}

export interface AiApi {
  getSettings(): Promise<AiSettings>
  savePanelState(panel: AiPanelState): Promise<AiSettings>
  saveActiveConversation(id?: string): Promise<AiSettings>
  saveProfile(profile: Partial<AiModelProfile> & Pick<AiModelProfile, 'name' | 'baseUrl' | 'apiKey' | 'model'>): Promise<AiSettings>
  deleteProfile(id: string): Promise<AiSettings>
  applyProfile(id: string): Promise<AiSettings>
  testProfile(profile: Pick<AiModelProfile, 'baseUrl' | 'apiKey' | 'model'>): Promise<AiProfileTestResult>
  listConversations(): Promise<AiConversation[]>
  getConversation(id: string): Promise<AiConversation | undefined>
  newConversation(): Promise<AiConversation>
  deleteConversation(id: string): Promise<void>
  sendMessage(request: AiSendRequest): Promise<AiSendStarted>
  abort(requestId: string): Promise<void>
  onDelta(callback: (event: AiStreamDelta) => void): () => void
  onDone(callback: (event: AiStreamDone) => void): () => void
  onError(callback: (event: AiStreamError) => void): () => void
}

export interface BackgroundApi {
  list(): Promise<BackgroundItem[]>
  add(): Promise<BackgroundItem[]>
  remove(id: string): Promise<BackgroundItem[]>
  getActiveId(): Promise<string | undefined>
  setActiveId(id?: string): Promise<void>
  loadImage(filePath: string): Promise<string | undefined>
}

export interface MultiTermApi {
  terminal: TerminalApi
  storage: StorageApi
  system: SystemApi
  ai: AiApi
  monitor: MonitorApi
  background: BackgroundApi
  platform: NodeJS.Platform
}
