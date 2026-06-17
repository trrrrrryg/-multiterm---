import { useEffect, useMemo, useRef, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { WebLinksAddon } from '@xterm/addon-web-links'
import type { TerminalSession } from '../../shared/types'
import type { Translation } from '../i18n'

interface TerminalViewProps {
  t: Translation
  session: TerminalSession
  active: boolean
  compact?: boolean
  resizeDelay?: number
}

const terminals = new Map<string, { terminal: Terminal; fit: FitAddon }>()

function quotePath(path: string): string {
  if (window.multiterm.platform === 'win32') return `'${path.replace(/'/g, "''")}'`
  return `'${path.replace(/'/g, "'\\''")}'`
}

function quotePaths(paths: string[]): string {
  return paths.map(quotePath).join(' ')
}

export default function TerminalView({ t, session, active, compact, resizeDelay = 0 }: TerminalViewProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const instance = useMemo(() => {
    const existing = terminals.get(session.id)
    if (existing) return existing

    const terminal = new Terminal({
      cursorBlink: true,
      convertEol: false,
      screenReaderMode: false,
      allowProposedApi: true,
      windowsPty: window.multiterm.platform === 'win32' ? { backend: 'conpty' } : undefined,
      fontFamily: 'Cascadia Mono, Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.15,
      smoothScrollDuration: 80,
      fastScrollModifier: 'alt',
      fastScrollSensitivity: 6,
      theme: {
        background: '#050505',
        foreground: '#e7f3df',
        cursor: '#a9d58f',
        cursorAccent: '#050505',
        selectionBackground: '#86ad7355',
        black: '#050505',
        red: '#b25f4a',
        green: '#a9d58f',
        yellow: '#d8b45d',
        blue: '#8eb8a6',
        magenta: '#caa4d4',
        cyan: '#9fd3c0',
        white: '#f8fbf5',
        brightBlack: '#705a45',
        brightRed: '#d57a62',
        brightGreen: '#c8e7b7',
        brightYellow: '#ebcf83',
        brightBlue: '#b6d7c8',
        brightMagenta: '#e0c0e8',
        brightCyan: '#c7eadf',
        brightWhite: '#ffffff'
      },
      scrollback: 8000
    })
    const fit = new FitAddon()
    terminal.loadAddon(fit)
    terminal.loadAddon(new Unicode11Addon())
    terminal.loadAddon(new WebLinksAddon())
    terminal.onData((data) => window.multiterm.terminal.write(session.id, data))
    const next = { terminal, fit }
    terminals.set(session.id, next)
    return next
  }, [session.id])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    if (!instance.terminal.element) {
      instance.terminal.open(element)
      instance.fit.fit()
      const { cols, rows } = instance.terminal
      window.multiterm.terminal.resize(session.id, cols, rows)
      instance.terminal.writeln(`\x1b[92m${t.connected}：${session.title}\x1b[0m`)
    } else if (instance.terminal.element.parentElement !== element) {
      element.appendChild(instance.terminal.element)
    }
    instance.terminal.unicode.activeVersion = '11'

    let resizeTimer: number | undefined

    const resize = () => {
      if (compact) return
      if (resizeTimer) window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        try {
          instance.fit.fit()
          if (!active) return
          const { cols, rows } = instance.terminal
          window.multiterm.terminal.resize(session.id, cols, rows)
        } catch {
          // xterm 在隐藏元素中 fit 可能失败，下一次显示时会再次触发。
        }
      }, resizeDelay)
    }

    const handleWheel = (event: WheelEvent) => {
      if (!instance.terminal.buffer.active.length) return
      event.preventDefault()
      const lines = Math.max(1, Math.ceil(Math.abs(event.deltaY) / 18))
      instance.terminal.scrollLines(event.deltaY > 0 ? lines : -lines)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(element)
    element.addEventListener('wheel', handleWheel, { passive: false })
    requestAnimationFrame(resize)
    return () => {
      observer.disconnect()
      if (resizeTimer) window.clearTimeout(resizeTimer)
      element.removeEventListener('wheel', handleWheel)
    }
  }, [active, compact, instance, resizeDelay, session.id, session.title, t])

  useEffect(() => {
    if (!active || compact) return

    const timer = window.setTimeout(() => {
      try {
        instance.fit.fit()
        const { cols, rows } = instance.terminal
        window.multiterm.terminal.resize(session.id, cols, rows)
      } catch {
        // 动画切换期间容器尺寸可能还未稳定，下一次 ResizeObserver 会再次处理。
      }
    }, resizeDelay)

    return () => window.clearTimeout(timer)
  }, [active, compact, instance, resizeDelay, session.id])

  useEffect(() => {
    const unsubscribe = window.multiterm.terminal.onData(({ id, data }) => {
      if (id === session.id) instance.terminal.write(data)
    })
    return unsubscribe
  }, [instance, session.id])

  const focusTerminal = () => {
    if (!compact) instance.terminal.focus()
  }

  const pasteTerminalText = (text: string) => {
    if (!text) return
    instance.terminal.paste(text)
    focusTerminal()
  }

  const pasteFiles = (files: FileList): boolean => {
    const paths = Array.from(files).map((file) => window.multiterm.system.getPathForFile(file)).filter(Boolean)
    if (!paths.length) return false
    pasteTerminalText(quotePaths(paths))
    return true
  }

  const pasteClipboard = async () => {
    const filePaths = await window.multiterm.system.getClipboardFilePaths()
    if (filePaths.length) {
      pasteTerminalText(quotePaths(filePaths))
      return
    }

    const imagePath = await window.multiterm.system.getClipboardImagePath()
    if (imagePath) {
      pasteTerminalText(quotePath(imagePath))
      return
    }

    const text = await window.multiterm.system.getClipboardText()
    pasteTerminalText(text)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (compact || !active) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v') {
      event.preventDefault()
      pasteClipboard().catch(console.error)
    }
  }

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (compact || !active) return
    event.preventDefault()
    if (event.clipboardData.files.length && pasteFiles(event.clipboardData.files)) return
    const text = event.clipboardData.getData('text')
    if (text) {
      pasteTerminalText(text)
    } else {
      pasteClipboard().catch(console.error)
    }
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (compact || !active) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (compact || !active) return
    event.preventDefault()
    if (event.dataTransfer.files.length && pasteFiles(event.dataTransfer.files)) return
    const text = event.dataTransfer.getData('text')
    if (text) pasteTerminalText(text)
  }

  return (
    <div
      ref={containerRef}
      className={`terminal-shell h-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[#050505] p-2 shadow-inner shadow-black/25 ${compact ? 'min-h-0' : 'min-h-[220px]'}`}
      tabIndex={compact ? -1 : 0}
      onClick={(event) => {
        event.stopPropagation()
        focusTerminal()
      }}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    />
  )
}
