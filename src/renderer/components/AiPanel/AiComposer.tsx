import { Plus, Send, Square } from 'lucide-react'
import type { Translation } from '../../i18n'

interface AiComposerProps {
  t: Translation
  draft: string
  disabled: boolean
  streamingRequestId?: string
  onDraftChange: (value: string) => void
  onSend: () => void
  onAbort: () => void
  onNewConversation: () => void
}

export default function AiComposer({ t, draft, disabled, streamingRequestId, onDraftChange, onSend, onAbort, onNewConversation }: AiComposerProps): JSX.Element {
  return (
    <div className="theme-border border-t p-3">
      <textarea
        className="input min-h-[76px] resize-none leading-5"
        value={draft}
        placeholder={t.ai.composerPlaceholder}
        disabled={disabled || Boolean(streamingRequestId)}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            onSend()
          }
        }}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <button className="btn-secondary" onClick={onNewConversation}>
          <Plus size={15} /> {t.ai.newConversation}
        </button>
        {streamingRequestId ? (
          <button className="btn-secondary" onClick={onAbort}>
            <Square size={14} /> {t.ai.stop}
          </button>
        ) : (
          <button className="btn-primary" disabled={disabled || !draft.trim()} onClick={onSend}>
            <Send size={15} /> {t.ai.send}
          </button>
        )}
      </div>
    </div>
  )
}
