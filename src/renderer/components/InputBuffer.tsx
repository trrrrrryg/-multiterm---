import Editor, { type OnMount, type BeforeMount } from '@monaco-editor/react'
import { Save, Send, TerminalSquare } from 'lucide-react'
import { useMemo } from 'react'
import type { Translation } from '../i18n'
import { useCommandStore, serializeCommandLibrary } from '../stores/commands'

interface InputBufferProps {
  t: Translation
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  onSend: (mode: 'execute' | 'paste') => void
}

const dangerousPatterns = [/\brm\s+-rf\b/i, /\bsudo\b/i, /\bdel\s+\/s\b/i, /\bformat\b/i, /\bRemove-Item\b.*\b-Recurse\b/i]

export function isDangerousCommand(value: string): boolean {
  return dangerousPatterns.some((pattern) => pattern.test(value))
}

export default function InputBuffer({ t, value, onChange, disabled, onSend }: InputBufferProps): JSX.Element {
  const { groups, commands, addCommand } = useCommandStore()
  const groupId = useMemo(() => groups[0]?.id ?? 'default', [groups])

  const send = (mode: 'execute' | 'paste') => {
    if (!value.trim()) return
    if (isDangerousCommand(value) && !window.confirm(t.dangerousConfirm)) return
    onSend(mode)
  }

  const saveAsCommand = async () => {
    if (!value.trim()) return
    const title = window.prompt(t.commandTitle, value.split('\n')[0].slice(0, 40))
    if (!title) return
    const command = {
      id: crypto.randomUUID(),
      groupId,
      title,
      content: value,
      description: t.savedFromBuffer
    }
    addCommand(command)
    const next = { groups, commands: [...commands, command] }
    await window.multiterm.storage.saveCommands(serializeCommandLibrary(next))
  }

  const handleBeforeMount: BeforeMount = (monaco) => {
    monaco.editor.defineTheme('multiterm-brown', {
      base: 'vs-dark',
      inherit: true,
      rules: [{ token: '', foreground: 'e7f3df', background: '2b1d13' }],
      colors: {
        'editor.background': '#050505',
        'editor.foreground': '#e7f3df',
        'editorCursor.foreground': '#a9d58f',
        'editorLineNumber.foreground': '#9f876f',
        'editorLineNumber.activeForeground': '#d8c7b2',
        'editor.selectionBackground': '#86ad7355',
        'editor.inactiveSelectionBackground': '#86ad7333',
        'editor.lineHighlightBackground': '#101010',
        'editorGutter.background': '#050505'
      }
    })
  }

  const handleMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => send('execute'))
  }

  return (
    <section className="theme-surface cjk-font mx-4 mb-4 flex h-56 flex-col overflow-hidden rounded-2xl border shadow-[0_-8px_30px_var(--shadow-green)] backdrop-blur">
      <div className="theme-border flex items-center justify-between border-b px-4 py-2">
        <div className="theme-text flex items-center gap-2 text-sm font-bold">
          <TerminalSquare size={16} /> {t.inputBuffer}
          {isDangerousCommand(value) ? <span className="rounded-full bg-[#f7d9a8] px-2 py-0.5 text-xs text-[#6f3b1c]">{t.dangerousWarning}</span> : null}
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" disabled={disabled || !value.trim()} onClick={() => send('paste')}>
            {t.pasteOnly}
          </button>
          <button className="btn-secondary" disabled={!value.trim()} onClick={saveAsCommand}>
            <Save size={15} /> {t.saveAsCommand}
          </button>
          <button className="btn-primary" disabled={disabled || !value.trim()} onClick={() => send('execute')}>
            <Send size={15} /> {t.sendExecute}
          </button>
        </div>
      </div>
      <Editor
        height="100%"
        defaultLanguage={window.multiterm.platform === 'win32' ? 'powershell' : 'shell'}
        theme="multiterm-brown"
        value={value}
        onChange={(next) => onChange(next ?? '')}
        beforeMount={handleBeforeMount}
        options={{ minimap: { enabled: false }, fontSize: 13, wordWrap: 'on', lineNumbers: 'on', scrollBeyondLastLine: false, scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 } }}
        onMount={handleMount}
      />
    </section>
  )
}
