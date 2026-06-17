import { useEffect, useMemo, useState } from 'react'
import type { AppSettings, CommandLibraryData, Language, TerminalSession } from '../shared/types'
import AiPanel from './components/AiPanel/AiPanel'
import AppMenuBar, { type RendererMenuAction } from './components/AppMenuBar'
import BackgroundDialog from './components/BackgroundDialog'
import InputBuffer from './components/InputBuffer'
import Sidebar from './components/Sidebar'
import SingleLayout from './components/SingleLayout'
import TileLayout from './components/TileLayout'
import TopBar from './components/TopBar'
import WelcomeScreen from './components/WelcomeScreen'
import { getTranslation } from './i18n'
import { useCommandStore } from './stores/commands'
import { useLayoutStore } from './stores/layout'
import { useTerminalStore } from './stores/terminals'

export default function App(): JSX.Element {
  const { sessions, activeTerminalId, setSessions, addSession, removeSession, updateSession, setActiveTerminalId } = useTerminalStore()
  const { mode, sidebarCollapsed, setMode, toggleMode, toggleSidebar } = useLayoutStore()
  const setLibrary = useCommandStore((state) => state.setLibrary)
  const [buffers, setBuffers] = useState<Record<string, string>>({})
  const [settings, setSettings] = useState<AppSettings>({ layoutMode: 'single', restoreSessions: false, theme: 'light', language: 'zh-CN' })
  const [showBgDialog, setShowBgDialog] = useState(false)
  const [activeBgId, setActiveBgId] = useState<string | undefined>()
  const [bgDataUrl, setBgDataUrl] = useState<string | undefined>()

  const t = useMemo(() => getTranslation(settings.language), [settings.language])
  const activeTerminal = useMemo(() => sessions.find((item) => item.id === activeTerminalId), [activeTerminalId, sessions])
  const activeBuffer = activeTerminalId ? buffers[activeTerminalId] ?? '' : ''
  const showWelcome = sessions.length === 0

  useEffect(() => {
    async function bootstrap() {
      const [commands, loadedSettings, layout, savedBgId, backgrounds] = await Promise.all([
        window.multiterm.storage.getCommands(),
        window.multiterm.storage.getSettings(),
        window.multiterm.storage.getLayout(),
        window.multiterm.background.getActiveId(),
        window.multiterm.background.list()
      ])

      setLibrary(normalizeCommandData(commands))
      setSettings(loadedSettings)
      setMode(loadedSettings.layoutMode)
      await window.multiterm.system.setTheme(loadedSettings.theme)

      if (savedBgId) {
        const bg = backgrounds.find((item) => item.id === savedBgId)
        if (bg) {
          setActiveBgId(savedBgId)
          const dataUrl = await window.multiterm.background.loadImage(bg.filePath)
          setBgDataUrl(dataUrl ?? undefined)
        }
      }

      if (loadedSettings.restoreSessions && layout?.sessions.length) {
        const restored: TerminalSession[] = []
        for (const item of layout.sessions) {
          restored.push(await window.multiterm.terminal.create({ cwd: item.cwd, title: item.title }))
        }
        setSessions(restored)
        setActiveTerminalId(layout.activeTerminalId && restored.some((item) => item.id === layout.activeTerminalId) ? layout.activeTerminalId : restored[0]?.id)
      }
    }

    bootstrap().catch((error) => console.error('bootstrap failed', error))
  }, [setActiveTerminalId, setLibrary, setMode, setSessions])

  useEffect(() => {
    const unsubscribeExit = window.multiterm.terminal.onExit(({ id, exitCode }) => {
      updateSession(id, { status: exitCode === 0 ? 'idle' : 'error' })
    })
    return unsubscribeExit
  }, [updateSession])

  useEffect(() => {
    window.multiterm.storage.saveSettings({ layoutMode: mode }).catch(console.error)
  }, [mode])

  useEffect(() => {
    window.multiterm.storage.saveLayout({
      sessions: sessions.map(({ id, title, cwd }) => ({ id, title, cwd })),
      activeTerminalId,
      layoutMode: mode
    }).catch(console.error)
  }, [activeTerminalId, mode, sessions])

  const createTerminal = async () => {
    const cwd = await window.multiterm.system.selectDirectory()
    if (!cwd) return
    const session = await window.multiterm.terminal.create({ cwd, title: directoryName(cwd) })
    addSession(session)
  }

  const updateRestoreSessions = async (restoreSessions: boolean) => {
    const next = await window.multiterm.storage.saveSettings({ restoreSessions })
    setSettings(next)
  }

  const updateLanguage = async (language: Language) => {
    const next = await window.multiterm.storage.saveSettings({ language })
    setSettings(next)
  }

  const updateTheme = async (theme: AppSettings['theme']) => {
    const next = await window.multiterm.storage.saveSettings({ theme })
    await window.multiterm.system.setTheme(theme)
    setSettings(next)
  }

  const renameTerminal = async (id: string, title: string) => {
    const renamed = await window.multiterm.terminal.rename(id, title)
    if (renamed) updateSession(id, renamed)
  }

  const closeTerminal = async (id: string) => {
    const target = sessions.find((item) => item.id === id)
    if (target?.status === 'running' && !window.confirm(t.closeRunningConfirm(target.title))) return
    await window.multiterm.terminal.close(id)
    removeSession(id)
  }

  const setActiveBuffer = (value: string) => {
    if (!activeTerminalId) return
    setBuffers((current) => ({ ...current, [activeTerminalId]: value }))
  }

  const sendToActiveTerminal = async (content: string, sendMode: 'execute' | 'paste' = 'execute') => {
    if (!activeTerminalId) return
    const targetId = activeTerminalId
    await window.multiterm.terminal.write(targetId, content)
    if (sendMode === 'execute') {
      await window.multiterm.terminal.write(targetId, '\r')
    }
    updateSession(targetId, { status: 'running' })
  }

  const sendBuffer = (sendMode: 'execute' | 'paste') => {
    if (!activeBuffer.trim()) return
    const content = activeBuffer
    sendToActiveTerminal(content, sendMode).catch(console.error)
    if (activeTerminalId) {
      setBuffers((current) => ({ ...current, [activeTerminalId]: '' }))
    }
  }

  const handleRendererAction = (action: RendererMenuAction) => {
    if (action === 'changeBackground') setShowBgDialog(true)
  }

  const handleBgSelect = async (id: string | undefined) => {
    await window.multiterm.background.setActiveId(id)
    setActiveBgId(id)
    if (id) {
      const backgrounds = await window.multiterm.background.list()
      const bg = backgrounds.find((item) => item.id === id)
      if (bg) {
        const dataUrl = await window.multiterm.background.loadImage(bg.filePath)
        setBgDataUrl(dataUrl ?? undefined)
      }
    } else {
      setBgDataUrl(undefined)
    }
  }

  return (
    <div data-theme={settings.theme} {...(bgDataUrl ? { 'data-bg': '' } : {})} className="theme-shell cjk-font relative flex h-screen w-screen flex-col overflow-hidden">
      {bgDataUrl ? (
        <div
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url('${bgDataUrl}')` }}
        />
      ) : null}
      <div className="relative z-10 flex h-full w-full flex-col">
        <AppMenuBar t={t} onRendererAction={handleRendererAction} />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {!showWelcome && !sidebarCollapsed ? (
          <Sidebar
            t={t}
            sessions={sessions}
            activeTerminalId={activeTerminalId}
            onCreateTerminal={createTerminal}
            onActivateTerminal={setActiveTerminalId}
            onRenameTerminal={renameTerminal}
            onCloseTerminal={closeTerminal}
            onSendCommand={(content) => sendToActiveTerminal(content, 'execute')}
          />
        ) : null}
        <main className="flex min-w-0 flex-1 flex-col">
          <TopBar
            t={t}
            mode={mode}
            language={settings.language}
            theme={settings.theme}
            sidebarCollapsed={sidebarCollapsed || showWelcome}
            hideSidebarToggle={showWelcome}
            onToggleMode={toggleMode}
            onToggleSidebar={toggleSidebar}
            onLanguageChange={updateLanguage}
            onThemeChange={updateTheme}
          />
          <div className="theme-stage min-h-0 flex-1">
            {showWelcome ? (
              <WelcomeScreen t={t} restoreSessions={settings.restoreSessions} onSelectDirectory={createTerminal} onToggleRestoreSessions={updateRestoreSessions} />
            ) : mode === 'single' ? (
              <SingleLayout t={t} sessions={sessions} activeTerminalId={activeTerminalId} />
            ) : (
              <TileLayout t={t} sessions={sessions} activeTerminalId={activeTerminalId} onActivateTerminal={setActiveTerminalId} />
            )}
          </div>
          {!showWelcome ? <InputBuffer t={t} value={activeBuffer} onChange={setActiveBuffer} disabled={!activeTerminal} onSend={sendBuffer} /> : null}
        </main>
          <AiPanel t={t} />
        </div>
      </div>
      {showBgDialog ? (
        <BackgroundDialog t={t} activeId={activeBgId} onClose={() => setShowBgDialog(false)} onSelect={handleBgSelect} />
      ) : null}
    </div>
  )
}

function normalizeCommandData(data: CommandLibraryData): CommandLibraryData {
  if (data.groups.length > 0) return data
  return {
    groups: [{ id: 'default', name: '默认分组' }],
    commands: data.commands.map((item) => ({ ...item, groupId: item.groupId || 'default' }))
  }
}

function directoryName(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  return normalized.split(/[\\/]/).pop() || path
}
