import Store from 'electron-store'
import type { AiConversation, AiModelProfile, AiPanelState, AiSettings, AppSettings, BackgroundItem, CommandLibraryData, MonitorSettings, MonitorSnapshot, PersistedLayout } from '../shared/types'

interface StoreShape {
  commands: CommandLibraryData
  settings: AppSettings
  layout?: PersistedLayout
  aiSettings: AiSettings
  aiConversations: AiConversation[]
  monitorSettings: MonitorSettings
  backgrounds: BackgroundItem[]
}

const defaultCommands: CommandLibraryData = {
  groups: [
    { id: 'git', name: 'Git 常用' },
    { id: 'node', name: 'Node / npm' },
    { id: 'system', name: '系统' }
  ],
  commands: [
    { id: 'git-status', groupId: 'git', title: '查看状态', content: 'git status', description: '查看当前仓库状态' },
    { id: 'git-log', groupId: 'git', title: '最近提交', content: 'git log --oneline -10', description: '查看最近 10 条提交' },
    { id: 'npm-install', groupId: 'node', title: '安装依赖', content: 'npm install', description: '安装 package.json 依赖' },
    { id: 'list-files', groupId: 'system', title: '列出文件', content: process.platform === 'win32' ? 'dir' : 'ls -la', description: '查看当前目录文件' }
  ]
}

const defaultSettings: AppSettings = {
  layoutMode: 'single',
  restoreSessions: false,
  theme: 'light',
  language: 'zh-CN'
}

export const AI_HISTORY_TTL_MS = 3 * 24 * 60 * 60 * 1000
export const AI_PANEL_MIN_WIDTH = 320
export const AI_PANEL_MAX_WIDTH = 640

const defaultAiSettings: AiSettings = {
  profiles: [],
  panel: {
    collapsed: false,
    width: 380
  }
}

const defaultMonitorTemplate = `({
  request: {
    url: "{{baseUrl}}/v1/usage",
    method: "GET",
    headers: {
      "Authorization": "Bearer {{apiKey}}"
    }
  },
  extractor: function(response) {
    const remaining = response?.remaining ?? response?.quota?.remaining ?? response?.balance
    const unit = response?.unit ?? response?.quota?.unit ?? "USD"
    return {
      isValid: response?.is_active ?? response?.isValid ?? true,
      invalidMessage: response?.error || response?.message,
      remaining,
      unit,
      planName: response?.plan || response?.planName || response?.quota?.plan,
      used: response?.used,
      total: response?.total,
      extra: {
        todayTokens: response?.todayTokens || response?.today_tokens,
        inputTokens: response?.inputTokens || response?.input_tokens,
        outputTokens: response?.outputTokens || response?.output_tokens,
        lastPromptTokens: response?.lastPromptTokens || response?.last_prompt_tokens,
        contextTotal: response?.contextTotal || response?.context_total,
        model: response?.model
      }
    }
  }
})`

const defaultMonitorSettings: MonitorSettings = {
  enabled: true,
  collapsed: true,
  baseUrl: '',
  apiKey: '',
  timeoutMs: 8000,
  intervalMinutes: 10,
  contextTotalTokens: 200_000,
  templateCode: defaultMonitorTemplate,
  mimoEnabled: false,
  mimoBaseUrl: '',
  mimoApiKey: ''
}

const store = new Store<StoreShape>({
  name: 'multiterm',
  defaults: {
    commands: defaultCommands,
    settings: defaultSettings,
    aiSettings: defaultAiSettings,
    aiConversations: [],
    monitorSettings: defaultMonitorSettings,
    backgrounds: []
  }
})

export function getCommands(): CommandLibraryData {
  return store.get('commands')
}

export function saveCommands(data: CommandLibraryData): CommandLibraryData {
  store.set('commands', data)
  return data
}

export function getSettings(): AppSettings {
  return { ...defaultSettings, ...store.get('settings') }
}

export function saveSettings(settings: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...settings }
  store.set('settings', next)
  return next
}

export function getLayout(): PersistedLayout | undefined {
  return store.get('layout')
}

export function saveLayout(layout: PersistedLayout): PersistedLayout {
  store.set('layout', layout)
  return layout
}

function normalizeMonitorSettings(settings?: MonitorSettings): MonitorSettings {
  const next = { ...defaultMonitorSettings, ...settings }
  next.timeoutMs = Math.max(1000, Math.round(Number(next.timeoutMs) || defaultMonitorSettings.timeoutMs))
  next.intervalMinutes = Math.max(1, Math.round(Number(next.intervalMinutes) || defaultMonitorSettings.intervalMinutes))
  next.contextTotalTokens = Math.max(1, Math.round(Number(next.contextTotalTokens) || defaultMonitorSettings.contextTotalTokens))
  next.baseUrl = next.baseUrl.trim()
  next.mimoBaseUrl = (next.mimoBaseUrl ?? '').trim()
  next.mimoApiKey = next.mimoApiKey ?? ''
  next.mimoEnabled = !!next.mimoEnabled
  return next
}

export function getMonitorSettings(): MonitorSettings {
  const settings = normalizeMonitorSettings(store.get('monitorSettings'))
  store.set('monitorSettings', settings)
  return settings
}

export function saveMonitorSettings(settings: Partial<MonitorSettings>): MonitorSettings {
  const current = getMonitorSettings()
  const next = normalizeMonitorSettings({ ...current, ...settings })
  store.set('monitorSettings', next)
  return next
}

export function saveMonitorSnapshot(snapshot: MonitorSnapshot): MonitorSnapshot {
  const settings = getMonitorSettings()
  store.set('monitorSettings', { ...settings, snapshot })
  return snapshot
}

function clampPanelWidth(width: number): number {
  return Math.min(AI_PANEL_MAX_WIDTH, Math.max(AI_PANEL_MIN_WIDTH, Math.round(width)))
}

function normalizeAiSettings(settings?: AiSettings): AiSettings {
  const next = { ...defaultAiSettings, ...settings }
  next.profiles = settings?.profiles ?? []
  next.panel = {
    ...defaultAiSettings.panel,
    ...settings?.panel,
    width: clampPanelWidth(settings?.panel?.width ?? defaultAiSettings.panel.width)
  }
  if (next.activeProfileId && !next.profiles.some((profile) => profile.id === next.activeProfileId)) {
    next.activeProfileId = next.profiles[0]?.id
  }
  return next
}

export function pruneAiConversations(now = Date.now()): void {
  const threshold = now - AI_HISTORY_TTL_MS
  const conversations = store.get('aiConversations', []).filter((item) => item.updatedAt >= threshold)
  store.set('aiConversations', conversations)
  const settings = normalizeAiSettings(store.get('aiSettings'))
  if (settings.activeConversationId && !conversations.some((item) => item.id === settings.activeConversationId)) {
    const newest = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)[0]
    store.set('aiSettings', { ...settings, activeConversationId: newest?.id })
  }
}

export function getAiSettings(): AiSettings {
  pruneAiConversations()
  const settings = normalizeAiSettings(store.get('aiSettings'))
  store.set('aiSettings', settings)
  return settings
}

export function saveAiSettings(settings: Partial<AiSettings>): AiSettings {
  const current = getAiSettings()
  const next = normalizeAiSettings({
    ...current,
    ...settings,
    panel: settings.panel ? { ...current.panel, ...settings.panel } : current.panel,
    profiles: settings.profiles ?? current.profiles
  })
  store.set('aiSettings', next)
  return next
}

export function saveAiPanelState(panel: AiPanelState): AiSettings {
  return saveAiSettings({
    panel: {
      collapsed: panel.collapsed,
      width: clampPanelWidth(panel.width)
    }
  })
}

export function saveAiActiveConversation(id?: string): AiSettings {
  return saveAiSettings({ activeConversationId: id })
}

export function saveAiProfile(input: Partial<AiModelProfile> & Pick<AiModelProfile, 'name' | 'baseUrl' | 'apiKey' | 'model'>): AiSettings {
  const current = getAiSettings()
  const now = Date.now()
  const existing = input.id ? current.profiles.find((profile) => profile.id === input.id) : undefined
  const profile: AiModelProfile = {
    id: existing?.id ?? crypto.randomUUID(),
    name: input.name.trim(),
    baseUrl: input.baseUrl.trim(),
    apiKey: input.apiKey,
    model: input.model.trim(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  }
  const profiles = existing
    ? current.profiles.map((item) => (item.id === profile.id ? profile : item))
    : [...current.profiles, profile]
  return saveAiSettings({ profiles, activeProfileId: current.activeProfileId ?? profile.id })
}

export function deleteAiProfile(id: string): AiSettings {
  const current = getAiSettings()
  const profiles = current.profiles.filter((profile) => profile.id !== id)
  return saveAiSettings({ profiles, activeProfileId: current.activeProfileId === id ? profiles[0]?.id : current.activeProfileId })
}

export function applyAiProfile(id: string): AiSettings {
  const current = getAiSettings()
  if (!current.profiles.some((profile) => profile.id === id)) return current
  return saveAiSettings({ activeProfileId: id })
}

export function listAiConversations(): AiConversation[] {
  pruneAiConversations()
  return store.get('aiConversations', []).sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getAiConversation(id: string): AiConversation | undefined {
  pruneAiConversations()
  return store.get('aiConversations', []).find((item) => item.id === id)
}

export function saveAiConversation(conversation: AiConversation): AiConversation {
  pruneAiConversations()
  const conversations = store.get('aiConversations', [])
  const next = conversations.some((item) => item.id === conversation.id)
    ? conversations.map((item) => (item.id === conversation.id ? conversation : item))
    : [...conversations, conversation]
  store.set('aiConversations', next)
  saveAiActiveConversation(conversation.id)
  return conversation
}

export function newAiConversation(): AiConversation {
  const now = Date.now()
  const conversation: AiConversation = {
    id: crypto.randomUUID(),
    title: '新对话',
    messages: [],
    createdAt: now,
    updatedAt: now
  }
  return saveAiConversation(conversation)
}

export function deleteAiConversation(id: string): void {
  const conversations = store.get('aiConversations', []).filter((item) => item.id !== id)
  store.set('aiConversations', conversations)
  const settings = getAiSettings()
  if (settings.activeConversationId === id) {
    saveAiActiveConversation(conversations.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id)
  }
}

export function getBackgrounds(): BackgroundItem[] {
  return store.get('backgrounds', [])
}

export function addBackground(item: BackgroundItem): BackgroundItem[] {
  const backgrounds = [...getBackgrounds(), item]
  store.set('backgrounds', backgrounds)
  return backgrounds
}

export function removeBackground(id: string): BackgroundItem[] {
  const backgrounds = getBackgrounds().filter((item) => item.id !== id)
  store.set('backgrounds', backgrounds)
  const settings = getSettings()
  if (settings.activeBackgroundId === id) {
    saveSettings({ activeBackgroundId: undefined })
  }
  return backgrounds
}

export function getActiveBackgroundId(): string | undefined {
  return getSettings().activeBackgroundId
}

export function setActiveBackgroundId(id?: string): void {
  saveSettings({ activeBackgroundId: id })
}
