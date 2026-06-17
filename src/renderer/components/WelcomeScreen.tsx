import { FolderOpen, RotateCcw, Sprout } from 'lucide-react'
import type { Translation } from '../i18n'

interface WelcomeScreenProps {
  t: Translation
  restoreSessions: boolean
  onSelectDirectory: () => void
  onToggleRestoreSessions: (value: boolean) => void
}

export default function WelcomeScreen({ t, restoreSessions, onSelectDirectory, onToggleRestoreSessions }: WelcomeScreenProps): JSX.Element {
  return (
    <div className="cjk-font flex h-full items-center justify-center p-8">
      <section className="theme-surface w-full max-w-2xl rounded-[2rem] border p-10 text-center shadow-2xl backdrop-blur">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#dff1d8] text-[#355026] shadow-inner">
          <Sprout size={34} />
        </div>
        <p className="theme-accent mb-2 text-sm font-semibold uppercase tracking-[0.35em]">{t.appName}</p>
        <h2 className="theme-text mb-3 text-3xl font-bold">{t.selectFolderTitle}</h2>
        <p className="theme-muted mx-auto mb-8 max-w-lg text-sm leading-6">
          {t.selectFolderDescription}
        </p>
        <button className="btn-primary mx-auto px-6 py-3 text-base" onClick={onSelectDirectory}>
          <FolderOpen size={20} /> {t.selectFolderButton}
        </button>
        <label className="theme-card mx-auto mt-6 flex max-w-sm cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#86ad73]"
            checked={restoreSessions}
            onChange={(event) => onToggleRestoreSessions(event.target.checked)}
          />
          <RotateCcw size={15} /> {t.restoreSessions}
        </label>
      </section>
    </div>
  )
}
