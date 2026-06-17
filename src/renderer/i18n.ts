import type { LayoutMode, Language, TerminalStatus } from '../shared/types'

export interface Translation {
  appName: string
  appSubtitle: string
  currentMode: string
  singleMode: string
  tileMode: string
  switchTo: string
  settings: string
  language: string
  chinese: string
  english: string
  theme: string
  light: string
  dark: string
  newTerminal: string
  terminalSessions: string
  renameTerminal: string
  closeRunningConfirm: (title: string) => string
  selectFolderTitle: string
  selectFolderDescription: string
  selectFolderButton: string
  restoreSessions: string
  emptyTerminalHint: string
  commandLibrary: string
  addGroup: string
  addCommand: string
  groupName: string
  commandTitle: string
  commandContent: string
  searchCommands: string
  placeholderPrompt: (name: string) => string
  inputBuffer: string
  dangerousWarning: string
  dangerousConfirm: string
  pasteOnly: string
  saveAsCommand: string
  sendExecute: string
  savedFromBuffer: string
  connected: string
  monitor: {
    title: string
    loading: string
    expand: string
    collapse: string
    context: string
    todayTokens: string
    balance: string
    noData: string
    invalid: string
    waiting: string
    refresh: string
    settings: string
    contextSource: string
    contextUsed: string
    inputTokens: string
    outputTokens: string
    plan: string
    updatedAt: string
    settingsTitle: string
    apiUrl: string
    apiKey: string
    timeout: string
    interval: string
    contextTotal: string
    enabled: string
    template: string
    templateHint: string
    cancel: string
    test: string
    testing: string
    testSuccess: string
    testFailed: string
    save: string
    noClaude: string
    currentTerminal: string
    mimoBalance: string
    mimoEnabled: string
    mimoEnabledHint: string
    mimoApiUrl: string
    mimoApiKey: string
    mimoTotalCredits: string
    mimoUsedCredits: string
    mimoUpdatedAt: string
  }
  ai: {
    panelTitle: string
    noModel: string
    history: string
    settings: string
    collapse: string
    expand: string
    emptyHint: string
    composerPlaceholder: string
    newConversation: string
    stop: string
    send: string
    modelSettings: string
    addModel: string
    editModel: string
    noProfiles: string
    profileName: string
    apiUrl: string
    apiKey: string
    modelName: string
    test: string
    apply: string
    edit: string
    delete: string
    deleteHistory: string
    closeSettings: string
    noHistory: string
    copy: string
    resizePanel: string
    sendFailed: string
    initFailed: string
    savedProfile: string
    testing: string
    savedKey: string
    saveChanges: string
    deleteProfileConfirm: (name: string) => string
  }
  background: {
    title: string
    import: string
    noBackgrounds: string
    deleteConfirm: string
    clear: string
    current: string
  }
  statuses: Record<TerminalStatus, string>
}

export const translations: Record<Language, Translation> = {
  'zh-CN': {
    appName: 'MultiTerm',
    appSubtitle: '清新多终端工作台',
    currentMode: '当前模式',
    singleMode: '单独模式',
    tileMode: '平铺模式',
    switchTo: '切换到',
    settings: '设置',
    language: '语言',
    chinese: '中文',
    english: 'English',
    theme: '主题',
    light: '浅色',
    dark: '深色',
    newTerminal: '新建',
    terminalSessions: '终端会话',
    renameTerminal: '终端名称',
    closeRunningConfirm: (title: string) => `终端"${title}"可能仍在运行，确认关闭吗？`,
    selectFolderTitle: '选择一个文件夹开始',
    selectFolderDescription: 'MultiTerm 会以你选择的文件夹作为工作目录创建终端。启动时默认停留在这里，避免自动打开无关终端。',
    selectFolderButton: '选择文件夹并打开终端',
    restoreSessions: '下次启动恢复上次终端布局',
    emptyTerminalHint: '选择文件夹后创建第一个终端',
    commandLibrary: '指令库',
    addGroup: '新增分组',
    addCommand: '新增指令',
    groupName: '分组名称',
    commandTitle: '指令标题',
    commandContent: '指令内容',
    searchCommands: '搜索指令',
    placeholderPrompt: (name: string) => `请输入 ${name}`,
    inputBuffer: '输入暂存区',
    dangerousWarning: '危险命令提醒',
    dangerousConfirm: '检测到可能危险的命令，确认发送吗？',
    pasteOnly: '仅粘贴',
    saveAsCommand: '保存为指令',
    sendExecute: '发送执行',
    savedFromBuffer: '从输入暂存区保存',
    connected: 'MultiTerm 已连接',
    monitor: {
      title: 'Claude Code 监控',
      loading: '正在加载监控模块...',
      expand: '展开',
      collapse: '收起',
      context: '上下文',
      todayTokens: '今日 Token',
      balance: '余额',
      noData: '暂无数据',
      invalid: '无效',
      waiting: '等待数据',
      refresh: '刷新',
      settings: '设置',
      contextSource: '上下文来源',
      contextUsed: '上下文用量',
      inputTokens: '输入 Token',
      outputTokens: '输出 Token',
      plan: '套餐',
      updatedAt: '更新时间',
      settingsTitle: 'Claude Code 监控设置',
      apiUrl: '中转站请求地址',
      apiKey: 'API Key',
      timeout: '超时时间（毫秒）',
      interval: '自动刷新间隔（分钟）',
      contextTotal: '模型最大上下文 Token',
      enabled: '启用自动刷新',
      template: '查询模板',
      templateHint: '上下文优先读取当前终端 Claude UI；未读到时使用本地 transcript 的当前会话累计输入 Token + 约 45K Claude Code 系统开销估算。中转站模板主要用于余额和今日 Token；支持 {{baseUrl}} 与 {{apiKey}}。',
      cancel: '取消',
      test: '测试查询',
      testing: '测试中...',
      testSuccess: '测试查询成功。',
      testFailed: '测试查询失败。',
      save: '保存',
      noClaude: '当前终端未检测到 Claude Code',
      currentTerminal: '当前终端',
      mimoBalance: 'MiMo 余额',
      mimoEnabled: '启用 MiMo 余额查询',
      mimoEnabledHint: '查询 MiMo API 平台的剩余额度',
      mimoApiUrl: 'MiMo API 地址',
      mimoApiKey: 'MiMo API Key',
      mimoTotalCredits: 'MiMo 总额度',
      mimoUsedCredits: 'MiMo 已用额度',
      mimoUpdatedAt: 'MiMo 更新时间'
    },
    ai: {
      panelTitle: 'AI 模块',
      noModel: '未配置模型',
      history: '历史对话',
      settings: '设置',
      collapse: '收起',
      expand: '展开 AI 模块',
      emptyHint: '我只能回答与终端命令、Shell、脚本执行、开发环境操作相关的问题。',
      composerPlaceholder: '询问终端命令、Shell、脚本或开发环境问题...',
      newConversation: '新对话',
      stop: '停止',
      send: '发送',
      modelSettings: 'AI 模型设置',
      addModel: '添加模型',
      editModel: '修改模型',
      noProfiles: '还没有模型配置',
      profileName: '配置名称',
      apiUrl: 'API URL',
      apiKey: 'API Key',
      modelName: '模型名称',
      test: '测试',
      apply: '应用',
      edit: '修改',
      delete: '删除',
      deleteHistory: '删除历史对话',
      closeSettings: '关闭 AI 设置',
      noHistory: '暂无历史对话',
      copy: '复制',
      resizePanel: '调整 AI 面板宽度',
      sendFailed: '发送失败。',
      initFailed: 'AI 初始化失败。',
      savedProfile: '已保存模型配置。',
      testing: '正在测试...',
      savedKey: '已保存 Key',
      saveChanges: '保存修改',
      deleteProfileConfirm: (name: string) => `确认删除模型\u201c${name}\u201d吗？`
    },
    background: {
      title: '更换背景',
      import: '导入图片',
      noBackgrounds: '暂无背景，点击导入添加',
      deleteConfirm: '确认删除该背景吗？',
      clear: '恢复默认',
      current: '当前'
    },
    statuses: {
      idle: '空闲',
      running: '运行中',
      unread: '有新输出',
      error: '异常'
    }
  },
  'en-US': {
    appName: 'MultiTerm',
    appSubtitle: 'Fresh multi-terminal workspace',
    currentMode: 'Mode',
    singleMode: 'Single',
    tileMode: 'Tile',
    switchTo: 'Switch to',
    settings: 'Settings',
    language: 'Language',
    chinese: '中文',
    english: 'English',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    newTerminal: 'New',
    terminalSessions: 'Terminal sessions',
    renameTerminal: 'Terminal name',
    closeRunningConfirm: (title: string) => `Terminal "${title}" may still be running. Close it?`,
    selectFolderTitle: 'Choose a folder to start',
    selectFolderDescription: 'MultiTerm creates a terminal using your selected folder as the working directory. It starts here by default to avoid opening unrelated terminals automatically.',
    selectFolderButton: 'Choose folder and open terminal',
    restoreSessions: 'Restore last terminal layout on next launch',
    emptyTerminalHint: 'Choose a folder to create the first terminal',
    commandLibrary: 'Command Library',
    addGroup: 'Add group',
    addCommand: 'Add command',
    groupName: 'Group name',
    commandTitle: 'Command title',
    commandContent: 'Command content',
    searchCommands: 'Search commands',
    placeholderPrompt: (name: string) => `Enter ${name}`,
    inputBuffer: 'Input buffer',
    dangerousWarning: 'Dangerous command',
    dangerousConfirm: 'This command may be dangerous. Send it anyway?',
    pasteOnly: 'Paste only',
    saveAsCommand: 'Save command',
    sendExecute: 'Send & run',
    savedFromBuffer: 'Saved from input buffer',
    connected: 'MultiTerm connected',
    monitor: {
      title: 'Claude Code Monitor',
      loading: 'Loading monitor...',
      expand: 'Expand',
      collapse: 'Collapse',
      context: 'Context',
      todayTokens: 'Today tokens',
      balance: 'Balance',
      noData: 'No data',
      invalid: 'Invalid',
      waiting: 'Waiting',
      refresh: 'Refresh',
      settings: 'Settings',
      contextSource: 'Context source',
      contextUsed: 'Context usage',
      inputTokens: 'Input tokens',
      outputTokens: 'Output tokens',
      plan: 'Plan',
      updatedAt: 'Updated',
      settingsTitle: 'Claude Code Monitor Settings',
      apiUrl: 'Proxy API URL',
      apiKey: 'API Key',
      timeout: 'Timeout (ms)',
      interval: 'Auto refresh interval (min)',
      contextTotal: 'Model max context tokens',
      enabled: 'Enable auto refresh',
      template: 'Query template',
      templateHint: 'Context is read from the current terminal Claude UI first; if unavailable, it is estimated from the local transcript by summing current-conversation input tokens plus about 45K Claude Code system overhead. Proxy templates are mainly for balance and today tokens; supports {{baseUrl}} and {{apiKey}}.',
      cancel: 'Cancel',
      test: 'Test query',
      testing: 'Testing...',
      testSuccess: 'Test query succeeded.',
      testFailed: 'Test query failed.',
      save: 'Save',
      noClaude: 'No Claude Code detected in current terminal',
      currentTerminal: 'Current terminal',
      mimoBalance: 'MiMo Balance',
      mimoEnabled: 'Enable MiMo balance query',
      mimoEnabledHint: 'Query MiMo API platform remaining credits',
      mimoApiUrl: 'MiMo API URL',
      mimoApiKey: 'MiMo API Key',
      mimoTotalCredits: 'MiMo Total Credits',
      mimoUsedCredits: 'MiMo Used Credits',
      mimoUpdatedAt: 'MiMo Updated'
    },
    ai: {
      panelTitle: 'AI Panel',
      noModel: 'No model configured',
      history: 'Conversation history',
      settings: 'Settings',
      collapse: 'Collapse',
      expand: 'Expand AI panel',
      emptyHint: 'I can only help with terminal commands, Shell, scripts, and development environment operations.',
      composerPlaceholder: 'Ask about terminal commands, Shell, scripts, or development environment issues...',
      newConversation: 'New chat',
      stop: 'Stop',
      send: 'Send',
      modelSettings: 'AI model settings',
      addModel: 'Add model',
      editModel: 'Edit model',
      noProfiles: 'No model profiles yet',
      profileName: 'Profile name',
      apiUrl: 'API URL',
      apiKey: 'API Key',
      modelName: 'Model name',
      test: 'Test',
      apply: 'Apply',
      edit: 'Edit',
      delete: 'Delete',
      deleteHistory: 'Delete conversation',
      closeSettings: 'Close AI settings',
      noHistory: 'No conversation history',
      copy: 'Copy',
      resizePanel: 'Resize AI panel',
      sendFailed: 'Send failed.',
      initFailed: 'AI initialization failed.',
      savedProfile: 'Model profile saved.',
      testing: 'Testing...',
      savedKey: 'Saved key',
      saveChanges: 'Save changes',
      deleteProfileConfirm: (name: string) => `Delete model profile "${name}"?`
    },
    background: {
      title: 'Change Background',
      import: 'Import Image',
      noBackgrounds: 'No backgrounds yet, click import to add',
      deleteConfirm: 'Delete this background?',
      clear: 'Reset to Default',
      current: 'Current'
    },
    statuses: {
      idle: 'Idle',
      running: 'Running',
      unread: 'Unread',
      error: 'Error'
    }
  }
}

export function getTranslation(language: Language): Translation {
  return translations[language] ?? translations['zh-CN']
}

export function modeLabel(mode: LayoutMode, t: Translation): string {
  return mode === 'single' ? t.singleMode : t.tileMode
}

export function statusLabel(status: TerminalStatus, t: Translation): string {
  return t.statuses[status]
}
