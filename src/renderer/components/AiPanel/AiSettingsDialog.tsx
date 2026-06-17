import { Check, Edit3, Plus, Trash2, Wifi } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { AiModelProfile, AiSettings } from '../../../shared/types'
import type { Translation } from '../../i18n'

interface AiSettingsDialogProps {
  t: Translation
  settings: AiSettings
  onClose: () => void
  onSettingsChange: (settings: AiSettings) => void
}

type DraftProfile = Pick<AiModelProfile, 'name' | 'baseUrl' | 'apiKey' | 'model'> & { id?: string }

const emptyDraft: DraftProfile = { name: '', baseUrl: '', apiKey: '', model: '' }

export default function AiSettingsDialog({ t, settings, onClose, onSettingsChange }: AiSettingsDialogProps): JSX.Element {
  const [draft, setDraft] = useState<DraftProfile>(emptyDraft)
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState('')
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setDraft(emptyDraft)
    setStatus('')
  }, [settings.profiles.length])

  useEffect(() => {
    dialogRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const updateDraft = (patch: Partial<DraftProfile>) => setDraft((current) => ({ ...current, ...patch }))

  const save = async () => {
    const next = await window.multiterm.ai.saveProfile(draft)
    onSettingsChange(next)
    setDraft(emptyDraft)
    setStatus(t.ai.savedProfile)
  }

  const test = async () => {
    setTesting(true)
    setStatus(t.ai.testing)
    const result = await window.multiterm.ai.testProfile(draft)
    setTesting(false)
    setStatus(result.message)
  }

  const apply = async (id: string) => {
    const next = await window.multiterm.ai.applyProfile(id)
    onSettingsChange(next)
  }

  const remove = async (profile: AiModelProfile) => {
    if (!window.confirm(t.ai.deleteProfileConfirm(profile.name))) return
    const next = await window.multiterm.ai.deleteProfile(profile.id)
    onSettingsChange(next)
    if (draft.id === profile.id) setDraft(emptyDraft)
  }

  const edit = (profile: AiModelProfile) => {
    setDraft({ id: profile.id, name: profile.name, baseUrl: profile.baseUrl, apiKey: profile.apiKey, model: profile.model })
    setStatus('')
  }

  return (
    <div className="theme-overlay fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="ai-settings-title" tabIndex={-1} className="theme-dialog grid max-h-[86vh] w-full max-w-4xl grid-cols-[260px_1fr] overflow-hidden rounded-[2rem] border shadow-2xl shadow-black/25">
        <aside className="theme-border min-h-[520px] border-r p-3">
          <div id="ai-settings-title" className="theme-text px-1 pb-3 text-base font-black">{t.ai.modelSettings}</div>
          <div className="simple-scrollbar max-h-[450px] space-y-2 overflow-y-auto pr-1">
            {settings.profiles.length === 0 ? <div className="theme-soft rounded-2xl border border-[var(--border)] p-4 text-center text-xs">{t.ai.noProfiles}</div> : null}
            {settings.profiles.map((profile) => {
              const active = profile.id === settings.activeProfileId
              return (
                <div key={profile.id} className={`rounded-2xl border p-3 ${active ? 'theme-active' : 'theme-card'}`}>
                  <div className="theme-text truncate text-sm font-bold">{profile.name}</div>
                  <div className="theme-muted mt-1 truncate text-xs">{profile.model}</div>
                  <div className="theme-soft mt-1 truncate text-[11px]">{safeHost(profile.baseUrl)} · {t.ai.savedKey}</div>
                  <div className="mt-2 flex gap-1">
                    <button className="icon-btn h-6 w-6" title={t.ai.apply} aria-label={t.ai.apply} onClick={() => apply(profile.id)}><Check size={13} /></button>
                    <button className="icon-btn h-6 w-6" title={t.ai.edit} aria-label={t.ai.edit} onClick={() => edit(profile)}><Edit3 size={13} /></button>
                    <button className="icon-btn h-6 w-6" title={t.ai.delete} aria-label={t.ai.delete} onClick={() => remove(profile)}><Trash2 size={13} className="text-[#c86f5d]" /></button>
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        <main className="p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="theme-text text-lg font-black">{draft.id ? t.ai.editModel : t.ai.addModel}</h2>
            <button className="icon-btn" aria-label={t.ai.closeSettings} title={t.ai.closeSettings} onClick={onClose}>×</button>
          </div>
          <div className="grid gap-3">
            <label className="theme-accent text-xs font-bold">{t.ai.profileName}<input className="input mt-1" value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} /></label>
            <label className="theme-accent text-xs font-bold">{t.ai.apiUrl}<input className="input mt-1" placeholder="https://api.example.com/v1" value={draft.baseUrl} onChange={(event) => updateDraft({ baseUrl: event.target.value })} /></label>
            <label className="theme-accent text-xs font-bold">{t.ai.apiKey}<input className="input mt-1" type="password" autoComplete="new-password" value={draft.apiKey} onChange={(event) => updateDraft({ apiKey: event.target.value })} /></label>
            <label className="theme-accent text-xs font-bold">{t.ai.modelName}<input className="input mt-1" placeholder="gpt-4o-mini" value={draft.model} onChange={(event) => updateDraft({ model: event.target.value })} /></label>
          </div>
          {status ? <div className="theme-muted mt-3 rounded-2xl border border-[var(--border)] px-3 py-2 text-sm">{status}</div> : null}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-secondary" onClick={test} disabled={testing || !draft.baseUrl.trim() || !draft.model.trim()}><Wifi size={15} /> {t.ai.test}</button>
            <button className="btn-primary" onClick={save} disabled={!draft.name.trim() || !draft.baseUrl.trim() || !draft.model.trim()}><Plus size={15} /> {draft.id ? t.ai.saveChanges : t.ai.addModel}</button>
          </div>
        </main>
      </div>
    </div>
  )
}

function safeHost(value: string): string {
  try {
    const withProtocol = /^[a-z]+:\/\//i.test(value) ? value : `https://${value}`
    return new URL(withProtocol).host
  } catch {
    return value
  }
}
