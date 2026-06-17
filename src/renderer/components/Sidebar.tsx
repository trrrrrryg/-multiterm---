import { Edit3, FolderPlus, Trash2 } from 'lucide-react'
import type { TerminalSession } from '../../shared/types'
import type { Translation } from '../i18n'
import CommandLibrary from './CommandLibrary'
import MonitorPanel from './MonitorPanel'

interface SidebarProps {
  t: Translation
  sessions: TerminalSession[]
  activeTerminalId?: string
  onCreateTerminal: () => void
  onActivateTerminal: (id: string) => void
  onRenameTerminal: (id: string, title: string) => void
  onCloseTerminal: (id: string) => void
  onSendCommand: (content: string) => void
}

const statusClass = {
  idle: 'bg-[#a7b09f]',
  running: 'bg-[#86ad73]',
  unread: 'bg-[#8eb8a6]',
  error: 'bg-[#c86f5d]'
}

export default function Sidebar({ t, sessions, activeTerminalId, onCreateTerminal, onActivateTerminal, onRenameTerminal, onCloseTerminal, onSendCommand }: SidebarProps): JSX.Element {
  return (
    <aside className="theme-surface cjk-font flex h-full w-80 shrink-0 flex-col border-r shadow-xl backdrop-blur">
      <div className="theme-border flex items-center justify-between border-b px-4 py-4">
        <div>
          <h1 className="theme-text text-xl font-black tracking-tight">{t.appName}</h1>
          <p className="theme-soft text-xs">{t.appSubtitle}</p>
        </div>
        <button className="btn-primary" onClick={onCreateTerminal}>
          <FolderPlus size={16} /> {t.newTerminal}
        </button>
      </div>

      <section className="theme-border border-b p-3">
        <div className="theme-accent mb-2 px-1 text-xs font-bold uppercase tracking-wide">{t.terminalSessions}</div>
        <div className="max-h-56 space-y-1 overflow-y-auto pr-1 simple-scrollbar">
          {sessions.map((session) => (
            <div key={session.id} className={`group flex items-center gap-2 rounded-xl border px-2 py-2 transition ${activeTerminalId === session.id ? 'theme-active' : 'border-transparent hover:bg-[var(--surface-hover)]'}`}>
              <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => onActivateTerminal(session.id)}>
                <span className={`h-2.5 w-2.5 rounded-full shadow-sm ${statusClass[session.status]}`} />
                <span className="theme-text truncate text-sm font-medium">{session.title}</span>
              </button>
              <button className="icon-btn opacity-0 group-hover:opacity-100" onClick={() => {
                const title = window.prompt(t.renameTerminal, session.title)
                if (title) onRenameTerminal(session.id, title)
              }}>
                <Edit3 size={13} />
              </button>
              <button className="icon-btn opacity-0 group-hover:opacity-100" onClick={() => onCloseTerminal(session.id)}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <CommandLibrary t={t} onSendCommand={onSendCommand} />
      </div>
      <MonitorPanel t={t} activeTerminalId={activeTerminalId} />
    </aside>
  )
}
