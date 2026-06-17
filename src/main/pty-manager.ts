import { EventEmitter } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { shell } from 'electron'
import type { IPty } from 'node-pty'
import type { TerminalCreateOptions, TerminalSession } from '../shared/types'

let pty: typeof import('node-pty') | undefined
try {
  pty = await import('node-pty')
} catch (error) {
  console.error('node-pty 加载失败，终端功能不可用。', error)
}

function stripAnsi(value: string): string {
  return value
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b[()][0-2AB]/g, '')
}

interface TerminalRecord {
  session: TerminalSession
  process?: IPty
  outputTail: string
  inputTail: string
  lastClaudeDetectedAt?: number
  lastClaudeContextPercent?: number
}

export class PtyManager extends EventEmitter {
  private terminals = new Map<string, TerminalRecord>()
  private counter = 1

  list(): TerminalSession[] {
    return Array.from(this.terminals.values()).map((item) => item.session)
  }

  create(options: TerminalCreateOptions = {}): TerminalSession {
    const id = crypto.randomUUID()
    const cwd = options.cwd ?? os.homedir()
    const session: TerminalSession = {
      id,
      cwd,
      title: options.title || `终端 ${this.counter++}`,
      status: 'idle',
      createdAt: Date.now()
    }

    const record: TerminalRecord = { session, outputTail: '', inputTail: '' }
    this.terminals.set(id, record)

    if (!pty) {
      session.status = 'error'
      queueMicrotask(() => {
        this.emit('data', { id, data: '\r\nnode-pty 加载失败：请运行 npm install 并确认原生模块编译成功。\r\n' })
      })
      return session
    }

    const shellPath = this.resolveShell()
    const env = {
      ...process.env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      WT_SESSION: process.env.WT_SESSION || 'MultiTerm',
      TERM_PROGRAM: 'MultiTerm',
      ConPTY_NO_QUICK_EDIT: '1'
    }
    const child = pty.spawn(shellPath.file, shellPath.args, {
      name: process.platform === 'win32' ? 'conpty' : 'xterm-256color',
      cols: options.cols ?? 100,
      rows: options.rows ?? 30,
      cwd,
      env
    })

    record.process = child
    session.status = 'running'

    child.onData((data) => {
      record.outputTail = (record.outputTail + stripAnsi(data)).slice(-12000)
      if (/claude(\s+code)?|Claude Code|esc to interrupt|ctrl\+r/i.test(record.outputTail)) {
        record.lastClaudeDetectedAt = Date.now()
      }
      const contextMatches = Array.from(record.outputTail.matchAll(/(\d{1,3})\s*%\s*context\s*used/gi))
      const latestContext = contextMatches.at(-1)?.[1]
      if (latestContext) {
        record.lastClaudeContextPercent = Math.max(0, Math.min(100, Number(latestContext)))
        record.lastClaudeDetectedAt = Date.now()
      }
      this.emit('data', { id, data })
    })

    child.onExit(({ exitCode, signal }) => {
      session.status = exitCode === 0 ? 'idle' : 'error'
      this.emit('exit', { id, exitCode, signal })
    })

    return session
  }

  write(id: string, data: string): void {
    const record = this.terminals.get(id)
    if (record) {
      record.inputTail = (record.inputTail + data).slice(-1000)
      if (/^\s*claude(\s|\r|\n|$)/i.test(record.inputTail)) {
        record.lastClaudeDetectedAt = Date.now()
      }
      if (/[\r\n]/.test(data)) record.inputTail = ''
    }
    record?.process?.write(data)
  }

  resize(id: string, cols: number, rows: number): void {
    const record = this.terminals.get(id)
    if (!record?.process || cols <= 0 || rows <= 0) return
    record.process.resize(cols, rows)
  }

  getSession(id: string): TerminalSession | undefined {
    return this.terminals.get(id)?.session
  }

  getClaudeState(id: string): { running: boolean; detectedAt?: number; cwd?: string; title?: string; contextPercent?: number } {
    const record = this.terminals.get(id)
    if (!record) return { running: false }
    const running = Boolean(record.lastClaudeDetectedAt)
    return {
      running,
      detectedAt: record.lastClaudeDetectedAt,
      cwd: record.session.cwd,
      title: record.session.title,
      contextPercent: record.lastClaudeContextPercent
    }
  }

  rename(id: string, title: string): TerminalSession | undefined {
    const record = this.terminals.get(id)
    if (!record) return undefined
    record.session.title = title.trim() || record.session.title
    return record.session
  }

  close(id: string): void {
    const record = this.terminals.get(id)
    if (!record) return
    record.process?.kill()
    this.terminals.delete(id)
  }

  closeAll(): void {
    for (const id of this.terminals.keys()) {
      this.close(id)
    }
  }

  private resolveShell(): { file: string; args: string[] } {
    if (process.platform === 'win32') {
      const pwsh = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
      return { file: pwsh, args: ['-NoLogo'] }
    }

    return { file: process.env.SHELL || '/bin/bash', args: [] }
  }
}

export function openPathInSystem(pathToOpen: string): void {
  shell.openPath(pathToOpen).catch((error) => console.error('openPath failed', error))
}
