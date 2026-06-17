import { Image, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { BackgroundItem } from '../../shared/types'
import type { Translation } from '../i18n'

interface BackgroundDialogProps {
  t: Translation
  activeId?: string
  onClose: () => void
  onSelect: (id: string | undefined) => void
}

export default function BackgroundDialog({ t, activeId, onClose, onSelect }: BackgroundDialogProps): JSX.Element {
  const [backgrounds, setBackgrounds] = useState<BackgroundItem[]>([])
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({})
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    window.multiterm.background.list().then(setBackgrounds).catch(console.error)
  }, [])

  useEffect(() => {
    for (const bg of backgrounds) {
      if (!imageUrls[bg.id]) {
        window.multiterm.background.loadImage(bg.filePath).then((dataUrl) => {
          if (dataUrl) {
            setImageUrls((prev) => ({ ...prev, [bg.id]: dataUrl }))
          }
        })
      }
    }
  }, [backgrounds])

  useEffect(() => {
    dialogRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const handleImport = async () => {
    const updated = await window.multiterm.background.add()
    setBackgrounds(updated)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.background.deleteConfirm)) return
    const updated = await window.multiterm.background.remove(id)
    setBackgrounds(updated)
  }

  const handleSelect = (id: string) => {
    onSelect(id === activeId ? undefined : id)
  }

  const handleClear = () => {
    onSelect(undefined)
  }

  return (
    <div className="theme-overlay fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="bg-dialog-title" tabIndex={-1} className="theme-dialog flex max-h-[80vh] w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] border shadow-2xl shadow-black/25">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
          <h2 id="bg-dialog-title" className="theme-text text-lg font-black">{t.background.title}</h2>
          <div className="flex items-center gap-2">
            <button className="btn-secondary" onClick={handleClear}>
              <X size={15} /> {t.background.clear}
            </button>
            <button className="btn-primary" onClick={handleImport}>
              <Plus size={15} /> {t.background.import}
            </button>
            <button className="icon-btn ml-2" aria-label="Close" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="simple-scrollbar flex-1 overflow-y-auto p-4">
          {backgrounds.length === 0 ? (
            <div className="theme-soft flex flex-col items-center justify-center gap-3 py-16">
              <Image size={48} className="opacity-30" />
              <p className="text-sm">{t.background.noBackgrounds}</p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
              {backgrounds.map((bg) => {
                const isActive = bg.id === activeId
                return (
                  <div
                    key={bg.id}
                    className={`group relative cursor-pointer overflow-hidden rounded-2xl border-2 transition ${isActive ? 'border-[var(--border-strong)] ring-2 ring-[var(--accent)]' : 'border-[var(--border-soft)] hover:border-[var(--border-strong)]'}`}
                    onClick={() => handleSelect(bg.id)}
                  >
                    <div className="aspect-video w-full bg-[var(--surface-soft)]">
                      {imageUrls[bg.id] ? (
                        <img
                          src={imageUrls[bg.id]}
                          alt={bg.name}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between px-3 py-2">
                      <span className="theme-muted truncate text-xs" title={bg.name}>{bg.name}</span>
                      <div className="flex items-center gap-1">
                        {isActive ? (
                          <span className="theme-accent text-[10px] font-bold">{t.background.current}</span>
                        ) : null}
                        <button
                          className="icon-btn h-5 w-5 opacity-0 transition group-hover:opacity-100"
                          title="Delete"
                          aria-label="Delete background"
                          onClick={(e) => { e.stopPropagation(); handleDelete(bg.id) }}
                        >
                          <Trash2 size={12} className="text-[#c86f5d]" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
