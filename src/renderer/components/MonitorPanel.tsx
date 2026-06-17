import { RefreshCw, Settings, WalletCards } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { MonitorSettings, MonitorSnapshot } from '../../shared/types'
import type { Translation } from '../i18n'

interface MonitorPanelProps {
  t: Translation
  activeTerminalId?: string
}

const numberFormatter = new Intl.NumberFormat('zh-CN')

export default function MonitorPanel({ t, activeTerminalId }: MonitorPanelProps): JSX.Element {
  const [settings, setSettings] = useState<MonitorSettings>()
  const [snapshot, setSnapshot] = useState<MonitorSnapshot>({})
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    Promise.all([window.multiterm.monitor.getSettings(), window.multiterm.monitor.getSnapshot(activeTerminalId)])
      .then(([loadedSettings, loadedSnapshot]) => {
        setSettings(loadedSettings)
        setSnapshot(loadedSnapshot)
      })
      .catch(console.error)
    const unsubscribeSnapshot = window.multiterm.monitor.onSnapshot((nextSnapshot) => {
      if (activeTerminalId && nextSnapshot.terminal?.terminalId !== activeTerminalId) return
      setSnapshot(nextSnapshot)
    })
    const unsubscribeError = window.multiterm.monitor.onError((event) => setMessage(event.message))
    return () => {
      unsubscribeSnapshot()
      unsubscribeError()
    }
  }, [activeTerminalId])

  const monitor = t.monitor
  const collapsed = settings?.collapsed ?? true
  const contextPercent = snapshot.contextUsage?.percent ?? 0
  const balanceLabel = useMemo(() => {
    const balance = snapshot.balance
    if (!balance) return monitor.noData
    if (!balance.isValid) return balance.invalidMessage || monitor.invalid
    if (balance.remaining === undefined || balance.remaining === null || balance.remaining === '') return monitor.noData
    return `${balance.unit ?? ''}${balance.remaining}`
  }, [monitor.invalid, monitor.noData, snapshot.balance])

  const mimoBalanceLabel = useMemo(() => {
    const mimo = snapshot.mimoBalance
    if (!mimo) return monitor.noData
    if (!mimo.isValid) return mimo.invalidMessage || monitor.invalid
    if (mimo.remaining === undefined || mimo.remaining === null || mimo.remaining === '') return monitor.noData
    return `${mimo.unit ?? ''}${mimo.remaining}`
  }, [monitor.invalid, monitor.noData, snapshot.mimoBalance])

  const saveSettings = async (patch: Partial<MonitorSettings>) => {
    const next = await window.multiterm.monitor.saveSettings(patch)
    setSettings(next)
  }

  const refresh = useCallback(async () => {
    setRefreshing(true)
    setMessage('')
    try {
      const next = await window.multiterm.monitor.refresh(activeTerminalId)
      setSnapshot(next)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setRefreshing(false)
    }
  }, [activeTerminalId])

  useEffect(() => {
    if (!activeTerminalId) return
    refresh().catch(console.error)
    const timer = window.setInterval(() => {
      refresh().catch(console.error)
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [activeTerminalId, refresh])

  if (!settings) {
    return (
      <section className="theme-border border-t p-3">
        <div className="theme-card rounded-2xl border p-3 text-xs theme-muted">{monitor.loading}</div>
      </section>
    )
  }

  return (
    <section className="theme-border shrink-0 border-t p-3">
      <div className="theme-card rounded-2xl border p-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <button
            className="flex min-w-0 flex-1 items-center justify-between text-left"
            onClick={() => saveSettings({ collapsed: !collapsed }).catch(console.error)}
          >
            <span className="theme-text flex min-w-0 items-center gap-2 text-sm font-black">
              <WalletCards size={15} className="shrink-0 text-[#86ad73]" /> <span className="truncate">{monitor.title}</span>
            </span>
            <span className="theme-soft ml-2 shrink-0 text-xs">{collapsed ? monitor.expand : monitor.collapse}</span>
          </button>
          {collapsed ? (
            <button className="icon-btn h-7 w-7 shrink-0" title={monitor.refresh} onClick={refresh} disabled={refreshing}>
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            </button>
          ) : null}
        </div>

        {snapshot.terminal && !snapshot.terminal.claudeRunning ? (
          <div className="theme-soft mt-2 rounded-xl border border-[var(--border-soft)] px-2 py-2 text-xs">
            {snapshot.terminal.message ?? monitor.noClaude}
          </div>
        ) : (
          <div className="mt-2 space-y-2 text-xs">
            <MetricRow label={monitor.context} value={`${contextPercent}%`} muted={snapshot.contextUsage?.source ?? monitor.waiting} />
            <ProgressBar percent={contextPercent} />
            <MetricRow label={monitor.todayTokens} value={formatTokens(snapshot.todayTokens?.totalTokens)} muted={snapshot.todayTokens?.source ?? monitor.waiting} />
            <MetricRow label={monitor.balance} value={balanceLabel} muted={snapshot.balance?.source ?? monitor.waiting} />
            {settings?.mimoEnabled ? (
              <MetricRow label={monitor.mimoBalance} value={mimoBalanceLabel} muted={snapshot.mimoBalance?.source ?? monitor.waiting} />
            ) : null}
          </div>
        )}

        {!collapsed ? (
          <div className="mt-3 space-y-2 border-t border-[var(--border-soft)] pt-3 text-xs">
            <DetailRow label={monitor.currentTerminal} value={snapshot.terminal?.title || monitor.noData} />
            {snapshot.terminal?.message ? <div className="rounded-xl border border-[var(--border-soft)] px-2 py-1.5 theme-soft">{snapshot.terminal.message}</div> : null}
            <DetailRow label={monitor.contextSource} value={snapshot.contextUsage?.source ?? monitor.noData} />
            <DetailRow label={monitor.contextUsed} value={formatContext(snapshot)} />
            <DetailRow label={monitor.inputTokens} value={formatTokens(snapshot.todayTokens?.inputTokens)} />
            <DetailRow label={monitor.outputTokens} value={formatTokens(snapshot.todayTokens?.outputTokens)} />
            <DetailRow label={monitor.plan} value={snapshot.balance?.planName || monitor.noData} />
            <DetailRow label={monitor.updatedAt} value={formatTime(snapshot.balance?.updatedAt)} />
            {settings?.mimoEnabled ? (
              <>
                <DetailRow label={monitor.mimoBalance} value={mimoBalanceLabel} />
                {snapshot.mimoBalance?.totalCredits ? <DetailRow label={monitor.mimoTotalCredits} value={String(snapshot.mimoBalance.totalCredits)} /> : null}
                {snapshot.mimoBalance?.usedCredits ? <DetailRow label={monitor.mimoUsedCredits} value={String(snapshot.mimoBalance.usedCredits)} /> : null}
                <DetailRow label={monitor.mimoUpdatedAt} value={formatTime(snapshot.mimoBalance?.updatedAt)} />
              </>
            ) : null}
            {message ? <div className="rounded-xl border border-[#c86f5d]/40 bg-[#c86f5d]/10 px-2 py-1.5 text-[#c86f5d]">{message}</div> : null}
            <div className="flex gap-2 pt-1">
              <button className="btn-secondary flex-1 justify-center" onClick={refresh} disabled={refreshing}>
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> {monitor.refresh}
              </button>
              <button className="btn-secondary flex-1 justify-center" onClick={() => setSettingsOpen(true)}>
                <Settings size={13} /> {monitor.settings}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {settingsOpen ? (
        <MonitorSettingsDialog
          t={t}
          settings={settings}
          testing={testing}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => saveSettings(next).then(() => setSettingsOpen(false))}
          onTest={async (next) => {
            setTesting(true)
            setMessage('')
            try {
              const result = await window.multiterm.monitor.testSettings(next)
              setSnapshot(result)
              setMessage(result.balance?.isValid ? monitor.testSuccess : result.balance?.invalidMessage ?? monitor.testFailed)
            } catch (error) {
              setMessage(error instanceof Error ? error.message : String(error))
            } finally {
              setTesting(false)
            }
          }}
        />
      ) : null}
    </section>
  )
}

function MetricRow({ label, value, muted }: { label: string; value: string; muted: string }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="theme-muted shrink-0">{label}</span>
      <span className="theme-text min-w-0 truncate font-black">{value}</span>
      <span className="theme-soft max-w-[72px] truncate text-[10px]">{muted}</span>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="theme-muted">{label}</span>
      <span className="theme-text min-w-0 truncate font-semibold">{value}</span>
    </div>
  )
}

function ProgressBar({ percent }: { percent: number }): JSX.Element {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-active)]">
      <div className="h-full rounded-full bg-[#86ad73] transition-all" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  )
}

function MonitorSettingsDialog({ t, settings, testing, onClose, onSave, onTest }: {
  t: Translation
  settings: MonitorSettings
  testing: boolean
  onClose: () => void
  onSave: (settings: Partial<MonitorSettings>) => Promise<void>
  onTest: (settings: MonitorSettings) => Promise<void>
}): JSX.Element {
  const [draft, setDraft] = useState(settings)
  const monitor = t.monitor

  const update = <K extends keyof MonitorSettings>(key: K, value: MonitorSettings[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center theme-overlay p-6 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-[2rem] theme-dialog border p-4 shadow-2xl shadow-black/20">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black theme-text">{monitor.settingsTitle}</h2>
          <button className="icon-btn" onClick={onClose}>×</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-bold theme-accent">
            {monitor.apiUrl}
            <input className="input mt-1" value={draft.baseUrl} onChange={(event) => update('baseUrl', event.target.value)} placeholder="https://api.example.com" />
          </label>
          <label className="block text-xs font-bold theme-accent">
            {monitor.apiKey}
            <input className="input mt-1" type="password" value={draft.apiKey} onChange={(event) => update('apiKey', event.target.value)} autoComplete="new-password" />
          </label>
          <label className="block text-xs font-bold theme-accent">
            {monitor.timeout}
            <input className="input mt-1" type="number" min={1000} value={draft.timeoutMs} onChange={(event) => update('timeoutMs', Number(event.target.value))} />
          </label>
          <label className="block text-xs font-bold theme-accent">
            {monitor.interval}
            <input className="input mt-1" type="number" min={1} value={draft.intervalMinutes} onChange={(event) => update('intervalMinutes', Number(event.target.value))} />
          </label>
          <label className="block text-xs font-bold theme-accent">
            {monitor.contextTotal}
            <input className="input mt-1" type="number" min={1} value={draft.contextTotalTokens} onChange={(event) => update('contextTotalTokens', Number(event.target.value))} />
          </label>
          <label className="mt-6 flex items-center gap-2 text-xs font-bold theme-accent">
            <input type="checkbox" checked={draft.enabled} onChange={(event) => update('enabled', event.target.checked)} />
            {monitor.enabled}
          </label>
        </div>

        <div className="mt-3 border-t border-[var(--border-soft)] pt-3">
          <div className="mb-2 flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-bold theme-accent">
              <input type="checkbox" checked={draft.mimoEnabled} onChange={(event) => update('mimoEnabled', event.target.checked)} />
              {monitor.mimoEnabled}
            </label>
            <span className="theme-soft text-[10px]">{monitor.mimoEnabledHint}</span>
          </div>
          {draft.mimoEnabled ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold theme-accent">
                {monitor.mimoApiUrl}
                <input className="input mt-1" value={draft.mimoBaseUrl} onChange={(event) => update('mimoBaseUrl', event.target.value)} placeholder="https://api.siliconflow.cn" />
              </label>
              <label className="block text-xs font-bold theme-accent">
                {monitor.mimoApiKey}
                <input className="input mt-1" type="password" value={draft.mimoApiKey} onChange={(event) => update('mimoApiKey', event.target.value)} autoComplete="new-password" />
              </label>
            </div>
          ) : null}
        </div>
        <label className="mt-3 block text-xs font-bold theme-accent">
          {monitor.template}
          <textarea
            className="mt-1 h-64 w-full resize-none rounded-2xl border border-[var(--border)] bg-[#050505] px-3 py-2 font-mono text-xs leading-5 text-[#e7f3df] shadow-inner shadow-black/25 outline-none transition focus:border-[var(--border-strong)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            value={draft.templateCode}
            onChange={(event) => update('templateCode', event.target.value)}
            spellCheck={false}
          />
        </label>
        <p className="theme-soft mt-2 text-xs">{monitor.templateHint}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose}>{monitor.cancel}</button>
          <button className="btn-secondary" disabled={testing} onClick={() => onTest(draft)}>
            <RefreshCw size={14} className={testing ? 'animate-spin' : ''} /> {testing ? monitor.testing : monitor.test}
          </button>
          <button className="btn-primary" onClick={() => onSave(draft)}>{monitor.save}</button>
        </div>
      </div>
    </div>
  )
}

function formatTokens(value?: number): string {
  if (value === undefined || Number.isNaN(value)) return '—'
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`
  return numberFormatter.format(value)
}

function formatContext(snapshot: MonitorSnapshot): string {
  const used = snapshot.contextUsage?.usedTokens
  const total = snapshot.contextUsage?.maxTokens
  if (!used && !total) return '—'
  return `${formatTokens(used)} / ${formatTokens(total)}`
}

function formatTime(value?: number): string {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}
