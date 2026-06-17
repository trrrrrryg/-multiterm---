import { Bot, ChevronRight, History, PanelRightClose, Settings } from 'lucide-react'
import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import type { AiConversation, AiPanelState } from '../../../shared/types'
import type { Translation } from '../../i18n'
import { useAiStore } from '../../stores/ai'
import AiComposer from './AiComposer'
import AiConversationList from './AiConversationList'
import AiMessageList from './AiMessageList'
import AiSettingsDialog from './AiSettingsDialog'

const MIN_WIDTH = 320
const MAX_WIDTH = 640

interface AiPanelProps {
  t: Translation
}

export default function AiPanel({ t }: AiPanelProps): JSX.Element {
  const {
    settings,
    conversations,
    activeConversation,
    draft,
    streamingRequestId,
    streamingConversationId,
    streamingContent,
    error,
    errorConversationId,
    setSettings,
    setConversations,
    setActiveConversation,
    setDraft,
    startStreaming,
    appendDelta,
    finishStreaming,
    setError
  } = useAiStore()
  const [showSettings, setShowSettings] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [panel, setPanel] = useState<AiPanelState>({ collapsed: false, width: 380 })

  const activeProfile = useMemo(() => settings?.profiles.find((profile) => profile.id === settings.activeProfileId), [settings])
  const visibleStreamingContent = streamingConversationId === activeConversation?.id ? streamingContent : ''
  const visibleError = !errorConversationId || errorConversationId === activeConversation?.id ? error : undefined

  useEffect(() => {
    let mounted = true
    async function bootstrap() {
      const [loadedSettings, loadedConversations] = await Promise.all([
        window.multiterm.ai.getSettings(),
        window.multiterm.ai.listConversations()
      ])
      if (!mounted) return
      setSettings(loadedSettings)
      setPanel(loadedSettings.panel)
      setConversations(loadedConversations)
      const activeId = loadedSettings.activeConversationId ?? loadedConversations[0]?.id
      const active = activeId ? await window.multiterm.ai.getConversation(activeId) : undefined
      const fallback = active ?? loadedConversations[0]
      if (fallback) await window.multiterm.ai.saveActiveConversation(fallback.id)
      if (mounted) setActiveConversation(fallback)
    }
    bootstrap().catch((err) => setError(err instanceof Error ? err.message : t.ai.initFailed))
    return () => { mounted = false }
  }, [setActiveConversation, setConversations, setError, setSettings, t.ai.initFailed])

  useEffect(() => {
    const offDelta = window.multiterm.ai.onDelta((event) => {
      if (event.requestId === useAiStore.getState().streamingRequestId) appendDelta(event.delta)
    })
    const offDone = window.multiterm.ai.onDone(async (event) => {
      if (event.requestId !== useAiStore.getState().streamingRequestId) return
      finishStreaming()
      const [nextConversation, nextConversations] = await Promise.all([
        window.multiterm.ai.getConversation(event.conversationId),
        window.multiterm.ai.listConversations()
      ])
      const currentActiveId = useAiStore.getState().activeConversation?.id
      if (nextConversation && currentActiveId === event.conversationId) setActiveConversation(nextConversation)
      setConversations(nextConversations)
    })
    const offError = window.multiterm.ai.onError((event) => {
      if (event.requestId === useAiStore.getState().streamingRequestId) setError(event.message, event.conversationId)
    })
    return () => {
      offDelta()
      offDone()
      offError()
    }
  }, [appendDelta, finishStreaming, setActiveConversation, setConversations, setError])

  const savePanel = async (next: AiPanelState) => {
    setPanel(next)
    const saved = await window.multiterm.ai.savePanelState(next)
    setSettings(saved)
  }

  const toggleCollapsed = () => {
    savePanel({ ...panel, collapsed: !panel.collapsed }).catch(console.error)
  }

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startWidth = panel.width
    let latestWidth = startWidth
    const handleMove = (moveEvent: globalThis.PointerEvent) => {
      latestWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth - (moveEvent.clientX - startX)))
      setPanel((current) => ({ ...current, width: latestWidth }))
    }
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      savePanel({ collapsed: panel.collapsed, width: latestWidth }).catch(console.error)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }

  const send = async () => {
    if (!draft.trim() || streamingRequestId) return
    setError(undefined)
    const content = draft
    try {
      const started = await window.multiterm.ai.sendMessage({ conversationId: activeConversation?.id, content })
      setDraft('')
      const nextConversation: AiConversation = {
        ...(activeConversation ?? { id: started.conversationId, title: content.trim().slice(0, 32) || t.ai.newConversation, messages: [], createdAt: Date.now(), updatedAt: Date.now() }),
        id: started.conversationId,
        messages: [...(activeConversation?.messages ?? []), started.userMessage],
        updatedAt: Date.now()
      }
      setActiveConversation(nextConversation)
      const nextSettings = await window.multiterm.ai.saveActiveConversation(started.conversationId)
      setSettings(nextSettings)
      if (started.blocked) {
        const [blockedConversation, nextConversations] = await Promise.all([
          window.multiterm.ai.getConversation(started.conversationId),
          window.multiterm.ai.listConversations()
        ])
        setActiveConversation(blockedConversation)
        setConversations(nextConversations)
        return
      }
      startStreaming(started.requestId, started.conversationId)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.ai.sendFailed, activeConversation?.id)
    }
  }

  const abort = () => {
    if (streamingRequestId) window.multiterm.ai.abort(streamingRequestId).catch(console.error)
  }

  const newConversation = async () => {
    const conversation = await window.multiterm.ai.newConversation()
    const nextConversations = await window.multiterm.ai.listConversations()
    setActiveConversation(conversation)
    setConversations(nextConversations)
    setDraft('')
    const nextSettings = await window.multiterm.ai.saveActiveConversation(conversation.id)
    setSettings(nextSettings)
  }

  const selectConversation = async (id: string) => {
    const conversation = await window.multiterm.ai.getConversation(id)
    if (!conversation) return
    setActiveConversation(conversation)
    const nextSettings = await window.multiterm.ai.saveActiveConversation(id)
    setSettings(nextSettings)
  }

  const deleteConversation = async (id: string) => {
    await window.multiterm.ai.deleteConversation(id)
    const nextConversations = await window.multiterm.ai.listConversations()
    setConversations(nextConversations)
    if (activeConversation?.id === id) setActiveConversation(nextConversations[0])
  }

  if (panel.collapsed) {
    return (
      <aside className="theme-surface flex h-full w-12 shrink-0 flex-col items-center border-l py-3">
        <button className="icon-btn" title={t.ai.expand} aria-label={t.ai.expand} onClick={toggleCollapsed}><ChevronRight size={17} /></button>
        <div className="mt-3 [writing-mode:vertical-rl] text-xs font-black tracking-[0.25em] text-[var(--accent)]">{t.ai.panelTitle}</div>
      </aside>
    )
  }

  return (
    <aside className="theme-surface relative flex h-full shrink-0 flex-col border-l" style={{ width: panel.width }}>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={panel.width}
        aria-label={t.ai.resizePanel}
        tabIndex={0}
        className="absolute inset-y-0 left-0 w-1 cursor-col-resize outline-none hover:bg-[var(--accent)] focus:bg-[var(--accent)]"
        onPointerDown={startResize}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          const delta = event.key === 'ArrowLeft' ? 24 : -24
          savePanel({ collapsed: panel.collapsed, width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, panel.width + delta)) }).catch(console.error)
        }}
      />
      <header className="theme-border flex h-14 items-center justify-between border-b px-4">
        <div className="min-w-0">
          <div className="theme-text flex items-center gap-2 text-sm font-black"><Bot size={16} /> {t.ai.panelTitle}</div>
          <div className="theme-soft truncate text-xs">{activeProfile ? activeProfile.name : t.ai.noModel}</div>
        </div>
        <div className="flex gap-1">
          <button className="icon-btn" title={t.ai.history} aria-label={t.ai.history} onClick={() => setShowHistory((current) => !current)}><History size={15} /></button>
          <button className="icon-btn" title={t.ai.settings} aria-label={t.ai.settings} onClick={() => setShowSettings(true)}><Settings size={15} /></button>
          <button className="icon-btn" title={t.ai.collapse} aria-label={t.ai.collapse} onClick={toggleCollapsed}><PanelRightClose size={15} /></button>
        </div>
      </header>
      {showHistory ? (
        <AiConversationList t={t} conversations={conversations} activeConversationId={activeConversation?.id} onSelect={selectConversation} onDelete={deleteConversation} />
      ) : null}
      <AiMessageList t={t} conversation={activeConversation} streamingContent={visibleStreamingContent} error={visibleError} />
      <AiComposer
        t={t}
        draft={draft}
        disabled={!activeProfile}
        streamingRequestId={streamingRequestId}
        onDraftChange={setDraft}
        onSend={send}
        onAbort={abort}
        onNewConversation={newConversation}
      />
      {showSettings && settings ? <AiSettingsDialog t={t} settings={settings} onClose={() => setShowSettings(false)} onSettingsChange={setSettings} /> : null}
    </aside>
  )
}
