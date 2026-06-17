import type { CSSProperties } from 'react'
import { Panel, PanelGroup } from 'react-resizable-panels'
import type { TerminalSession } from '../../shared/types'
import type { Translation } from '../i18n'
import { statusLabel } from '../i18n'
import TerminalView from './TerminalView'

interface TileLayoutProps {
  t: Translation
  sessions: TerminalSession[]
  activeTerminalId?: string
  onActivateTerminal: (id: string) => void
}

export default function TileLayout({ t, sessions, activeTerminalId, onActivateTerminal }: TileLayoutProps): JSX.Element {
  if (sessions.length === 0) {
    return <div className="theme-soft cjk-font flex h-full items-center justify-center">{t.emptyTerminalHint}</div>
  }

  if (sessions.length >= 3) {
    return <StageManagerLayout t={t} sessions={sessions} activeTerminalId={activeTerminalId} onActivateTerminal={onActivateTerminal} />
  }

  const midpoint = Math.ceil(sessions.length / 2)
  const columns = [sessions.slice(0, midpoint), sessions.slice(midpoint)].filter((column) => column.length > 0)

  return (
    <div className="h-full p-4">
      <PanelGroup direction="horizontal" className="h-full gap-3">
        {columns.map((column, columnIndex) => (
          <Panel key={columnIndex} minSize={25}>
            <PanelGroup direction="vertical" className="h-full gap-3">
              {column.map((session) => (
                <Panel key={session.id} minSize={20}>
                  <div className={`theme-card h-full rounded-3xl border p-2 shadow-lg transition ${session.id === activeTerminalId ? 'theme-active' : ''}`} onClick={() => onActivateTerminal(session.id)}>
                    <div className="cjk-font mb-1 flex items-center justify-between px-2 py-1 text-xs font-semibold theme-muted">
                      <span className="truncate">{session.title}</span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--text-accent)]">{statusLabel(session.status, t)}</span>
                    </div>
                    <div className="h-[calc(100%-30px)]">
                      <TerminalView t={t} session={session} active={session.id === activeTerminalId} />
                    </div>
                  </div>
                </Panel>
              ))}
            </PanelGroup>
          </Panel>
        ))}
      </PanelGroup>
    </div>
  )
}

function StageManagerLayout({ t, sessions, activeTerminalId, onActivateTerminal }: TileLayoutProps): JSX.Element {
  const active = sessions.find((item) => item.id === activeTerminalId) ?? sessions[0]
  const secondarySessions = sessions.filter((item) => item.id !== active.id)
  const secondaryCount = secondarySessions.length
  const secondaryGap = 2
  const secondaryHeight = Math.min(24, (86 - secondaryGap * Math.max(0, secondaryCount - 1)) / secondaryCount)
  const secondaryById = new Map(secondarySessions.map((session, index) => [session.id, index]))

  return (
    <div className="relative h-full overflow-hidden p-4">
      <div className="absolute inset-y-4 left-4 w-[23%] rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] shadow-inner shadow-[var(--shadow-green)]" />
      {sessions.map((session) => {
        const isActive = session.id === active.id
        const secondaryIndex = secondaryById.get(session.id) ?? 0
        const style: CSSProperties = isActive
          ? {
              left: '26%',
              top: '4%',
              width: '72%',
              height: '92%',
              zIndex: 30,
              transform: 'scale(1)'
            }
          : {
              left: '2%',
              top: `${7 + secondaryIndex * (secondaryHeight + secondaryGap)}%`,
              width: '21%',
              height: `${secondaryHeight}%`,
              zIndex: 20 - secondaryIndex,
              transform: 'scale(0.96)'
            }

        return (
          <div
            key={session.id}
            role="button"
            tabIndex={0}
            className={`theme-card absolute rounded-3xl border p-2 text-left shadow-2xl shadow-[var(--shadow-green)] outline-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${isActive ? 'theme-active' : ''}`}
            style={style}
            onClick={() => onActivateTerminal(session.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onActivateTerminal(session.id)
            }}
          >
            <div className={`cjk-font mb-1 flex items-center justify-between px-2 py-1 font-semibold theme-muted ${isActive ? 'text-xs' : 'text-[11px]'}`}>
              <span className="truncate">{session.title}</span>
              <span className="ml-2 shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--text-accent)]">{statusLabel(session.status, t)}</span>
            </div>
            <div className="h-[calc(100%-30px)] min-h-0 overflow-hidden rounded-2xl">
              <TerminalView t={t} session={session} active={isActive} compact={!isActive} resizeDelay={isActive ? 520 : 0} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
