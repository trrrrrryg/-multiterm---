import { MessageSquare, Trash2 } from 'lucide-react'
import type { AiConversation } from '../../../shared/types'
import type { Translation } from '../../i18n'

interface AiConversationListProps {
  t: Translation
  conversations: AiConversation[]
  activeConversationId?: string
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

export default function AiConversationList({ t, conversations, activeConversationId, onSelect, onDelete }: AiConversationListProps): JSX.Element {
  return (
    <div className="theme-border simple-scrollbar max-h-48 overflow-y-auto border-b p-2">
      {conversations.length === 0 ? <div className="theme-soft px-2 py-4 text-center text-xs">{t.ai.noHistory}</div> : null}
      <div className="space-y-1">
        {conversations.map((conversation) => (
          <div key={conversation.id} className={`group flex items-center gap-2 rounded-xl border px-2 py-2 transition ${conversation.id === activeConversationId ? 'theme-active' : 'border-transparent hover:bg-[var(--surface-hover)]'}`}>
            <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => onSelect(conversation.id)}>
              <MessageSquare size={13} className="shrink-0 text-[var(--accent)]" />
              <span className="theme-text truncate text-xs font-semibold">{conversation.title}</span>
            </button>
            <button className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" title={t.ai.deleteHistory} aria-label={t.ai.deleteHistory} onClick={() => onDelete(conversation.id)}>
              <Trash2 size={13} className="text-[#c86f5d]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
