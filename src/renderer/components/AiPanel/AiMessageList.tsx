import { useEffect, useRef } from 'react'
import type { AiConversation } from '../../../shared/types'
import type { Translation } from '../../i18n'
import AiMessageContent from './AiMessageContent'

interface AiMessageListProps {
  t: Translation
  conversation?: AiConversation
  streamingContent: string
  error?: string
}

export default function AiMessageList({ t, conversation, streamingContent, error }: AiMessageListProps): JSX.Element {
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const messages = conversation?.messages ?? []

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, streamingContent])

  return (
    <div className="simple-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
      {!messages.length && !streamingContent ? (
        <div className="theme-card flex h-full min-h-[220px] flex-col items-center justify-center rounded-3xl border p-6 text-center">
          <div className="theme-text text-base font-black">{t.ai.panelTitle}</div>
          <p className="theme-muted mt-2 text-sm leading-6">{t.ai.emptyHint}</p>
        </div>
      ) : null}
      <div className="space-y-3">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] rounded-3xl border px-3 py-2 shadow-sm ${message.role === 'user' ? 'border-[var(--border-strong)] bg-[var(--accent-soft)] theme-text' : 'theme-card'}`}>
              <AiMessageContent t={t} content={message.content} />
            </div>
          </div>
        ))}
        {streamingContent ? (
          <div className="flex justify-start">
            <div className="theme-card max-w-[92%] rounded-3xl border px-3 py-2 shadow-sm">
              <AiMessageContent t={t} content={streamingContent} />
            </div>
          </div>
        ) : null}
        {error ? <div className="rounded-2xl border border-[#c86f5d]/60 bg-[#c86f5d]/10 px-3 py-2 text-sm text-[#d57a62]">{error}</div> : null}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
