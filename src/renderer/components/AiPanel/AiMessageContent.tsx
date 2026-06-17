import type { Translation } from '../../i18n'

interface Segment {
  type: 'text' | 'code'
  content: string
  language?: string
}

interface AiMessageContentProps {
  t: Translation
  content: string
}

function parseContent(content: string): Segment[] {
  const segments: Segment[] = []
  const regex = /```(\w+)?\n([\s\S]*?)```/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(content))) {
    if (match.index > lastIndex) segments.push({ type: 'text', content: content.slice(lastIndex, match.index) })
    segments.push({ type: 'code', language: match[1], content: match[2] })
    lastIndex = regex.lastIndex
  }
  if (lastIndex < content.length) segments.push({ type: 'text', content: content.slice(lastIndex) })
  return segments.length ? segments : [{ type: 'text', content }]
}

export default function AiMessageContent({ t, content }: AiMessageContentProps): JSX.Element {
  const segments = parseContent(content)
  return (
    <div className="space-y-2 text-sm leading-6">
      {segments.map((segment, index) => segment.type === 'code' ? (
        <div key={index} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[#050505]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-1.5 text-xs text-[#c8e7b7]">
            <span>{segment.language || 'command'}</span>
            <button className="rounded-lg px-2 py-0.5 hover:bg-white/10" onClick={() => navigator.clipboard.writeText(segment.content).catch(console.error)}>{t.ai.copy}</button>
          </div>
          <pre className="simple-scrollbar max-h-56 overflow-auto p-3 text-xs text-[#e7f3df]"><code>{segment.content}</code></pre>
        </div>
      ) : (
        <div key={index} className="whitespace-pre-wrap break-words">{segment.content}</div>
      ))}
    </div>
  )
}
