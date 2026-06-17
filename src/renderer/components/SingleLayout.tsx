import type { TerminalSession } from '../../shared/types'
import type { Translation } from '../i18n'
import TerminalView from './TerminalView'

interface SingleLayoutProps {
  t: Translation
  sessions: TerminalSession[]
  activeTerminalId?: string
}

export default function SingleLayout({ t, sessions, activeTerminalId }: SingleLayoutProps): JSX.Element {
  const active = sessions.find((item) => item.id === activeTerminalId) ?? sessions[0]

  if (!active) {
    return <div className="theme-soft cjk-font flex h-full items-center justify-center">{t.emptyTerminalHint}</div>
  }

  return (
    <div className="h-full p-4">
      <TerminalView key={active.id} t={t} session={active} active />
    </div>
  )
}
