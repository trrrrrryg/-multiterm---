import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import type { WebContents } from 'electron'
import { getMonitorSettings, saveMonitorSnapshot } from './storage'
import type { MonitorBalanceResult, MonitorQueryRequestConfig, MonitorSettings, MonitorSnapshot } from '../shared/types'

const DEFAULT_CONTEXT_TOTAL = 200_000
const CLAUDE_CONTEXT_SYSTEM_OVERHEAD = 45_000
const DEFAULT_TIMEOUT_MS = 8000
const TRANSCRIPT_SCAN_LIMIT = 80

export interface MonitorTerminalTarget {
  terminalId?: string
  title?: string
  cwd?: string
  claudeRunning: boolean
  detectedAt?: number
  contextPercent?: number
}

interface ParsedTemplate {
  request?: MonitorQueryRequestConfig
  extractor?: (response: unknown) => MonitorBalanceResult
}

interface UsageSummary {
  contextUsage?: MonitorSnapshot['contextUsage']
  todayTokens?: MonitorSnapshot['todayTokens']
  transcriptPath?: string
}

interface ParsedTranscriptEntry {
  usage?: { inputTokens: number; outputTokens: number; totalTokens: number; contextTokens: number }
  timestampMs: number
  localDate?: string
  uuid?: string
  parentUuid?: string
}

function sendToRenderer(webContents: WebContents, channel: string, payload: unknown): void {
  if (webContents.isDestroyed()) return
  try {
    webContents.send(channel, payload)
  } catch (error) {
    if (!webContents.isDestroyed()) console.error('monitor send failed', error)
  }
}

function replaceVariables(value: string, settings: MonitorSettings): string {
  return value
    .replace(/\{\{\s*apiKey\s*\}\}/g, settings.apiKey)
    .replace(/\{\{\s*baseUrl\s*\}\}/g, settings.baseUrl.replace(/\/+$/, ''))
}

function normalizeHeaders(headers: Record<string, string> | undefined, settings: MonitorSettings): Record<string, string> {
  const next: Record<string, string> = {}
  Object.entries(headers ?? {}).forEach(([key, value]) => {
    next[key] = replaceVariables(String(value), settings)
  })
  return next
}

function parseTemplate(templateCode: string): ParsedTemplate {
  const sandbox = Object.create(null) as Record<string, unknown>
  const script = new vm.Script(`"use strict";\n(${templateCode})`)
  const context = vm.createContext(sandbox, {
    codeGeneration: {
      strings: false,
      wasm: false
    }
  })
  const value = script.runInContext(context, { timeout: 1000 }) as ParsedTemplate
  if (!value || typeof value !== 'object') throw new Error('模板必须返回一个对象。')
  if (!value.request || typeof value.request !== 'object') throw new Error('模板缺少 request 配置。')
  if (typeof value.extractor !== 'function') throw new Error('模板缺少 extractor 函数。')
  return value
}

function runExtractor(extractor: (response: unknown) => MonitorBalanceResult, response: unknown): MonitorBalanceResult {
  const sandbox = vm.createContext({ response, extractor }, {
    codeGeneration: {
      strings: false,
      wasm: false
    }
  })
  const result = vm.runInContext('extractor(response)', sandbox, { timeout: 1000 }) as MonitorBalanceResult
  if (!result || typeof result !== 'object') throw new Error('extractor 必须返回对象。')
  return result
}

function buildContextUsage(result: MonitorBalanceResult, settings: MonitorSettings): MonitorSnapshot['contextUsage'] | undefined {
  const extra = result.extra ?? {}
  const used = Number(extra.lastPromptTokens ?? extra.promptTokens ?? extra.contextTokens ?? extra.inputTokens ?? extra.input_tokens ?? extra.prompt_tokens)
  const total = Number(extra.contextTotal ?? extra.maxContextTokens ?? settings.contextTotalTokens ?? DEFAULT_CONTEXT_TOTAL)
  if (!Number.isFinite(used) || used <= 0 || !Number.isFinite(total) || total <= 0) return undefined
  return {
    percent: Math.max(0, Math.min(100, Math.round((used / total) * 100))),
    usedTokens: Math.round(used),
    maxTokens: Math.round(total),
    source: '中转站最近请求',
    updatedAt: Date.now()
  }
}

function buildTodayTokens(result: MonitorBalanceResult): MonitorSnapshot['todayTokens'] | undefined {
  const extra = result.extra ?? {}
  const inputTokens = Number(extra.inputTokens ?? extra.todayInputTokens ?? extra.input_tokens ?? extra.prompt_tokens)
  const outputTokens = Number(extra.outputTokens ?? extra.todayOutputTokens ?? extra.output_tokens ?? extra.completion_tokens)
  const totalTokens = Number(extra.todayTokens ?? extra.totalTokens ?? extra.total_tokens ?? extra.tokens ?? result.used)
  const total = Number.isFinite(totalTokens)
    ? totalTokens
    : Number.isFinite(inputTokens) || Number.isFinite(outputTokens)
      ? (Number.isFinite(inputTokens) ? inputTokens : 0) + (Number.isFinite(outputTokens) ? outputTokens : 0)
      : undefined
  if (!Number.isFinite(total)) return undefined
  return {
    inputTokens: Number.isFinite(inputTokens) ? Math.round(inputTokens) : undefined,
    outputTokens: Number.isFinite(outputTokens) ? Math.round(outputTokens) : undefined,
    totalTokens: Math.round(total!),
    source: '中转站 usage',
    date: formatLocalDate(new Date())
  }
}

function defaultSnapshot(settings: MonitorSettings): MonitorSnapshot {
  return {
    contextUsage: {
      percent: 0,
      maxTokens: settings.contextTotalTokens,
      source: '等待中转站数据',
      updatedAt: Date.now()
    },
    todayTokens: {
      totalTokens: 0,
      source: '等待中转站数据',
      date: formatLocalDate(new Date())
    }
  }
}

function noClaudeSnapshot(target?: MonitorTerminalTarget): MonitorSnapshot {
  return {
    terminal: {
      terminalId: target?.terminalId,
      title: target?.title,
      claudeRunning: false,
      message: target?.terminalId ? '当前终端未检测到 Claude Code' : '未选择终端'
    }
  }
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function toNumber(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function transcriptProjectName(cwd: string): string {
  return cwd.replace(/[:\\/]+/g, '-').replace(/^-+/, '')
}

function transcriptProjectCandidates(cwd: string): string[] {
  const normalized = cwd.replace(/[\\/]+$/, '')
  const names = new Set<string>()
  names.add(transcriptProjectName(normalized))
  names.add(normalized.replace(/:/g, '').replace(/[\\/]+/g, '-'))
  names.add(normalized.replace(/:/g, '-').replace(/[\\/]+/g, '-'))
  return Array.from(names).filter(Boolean)
}

function listTranscriptFiles(root: string): string[] {
  const files: Array<{ file: string; mtimeMs: number }> = []
  const visit = (dir: string) => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }

    entries.forEach((entry) => {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        visit(fullPath)
        return
      }
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) return
      try {
        files.push({ file: fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs })
      } catch {
        // 忽略读取失败的历史文件。
      }
    })
  }

  visit(root)
  return files
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, TRANSCRIPT_SCAN_LIMIT)
    .map((item) => item.file)
}

function readFileTail(file: string, maxBytes = 16 * 1024 * 1024): string {
  const stat = fs.statSync(file)
  const start = Math.max(0, stat.size - maxBytes)
  const length = stat.size - start
  const buffer = Buffer.alloc(length)
  const fd = fs.openSync(file, 'r')
  try {
    fs.readSync(fd, buffer, 0, length, start)
  } finally {
    fs.closeSync(fd)
  }
  const text = buffer.toString('utf8')
  if (start === 0) return text
  const firstNewline = text.indexOf('\n')
  return firstNewline >= 0 ? text.slice(firstNewline + 1) : ''
}

function readUsageFromEntry(entry: unknown): { inputTokens: number; outputTokens: number; totalTokens: number; contextTokens: number } | undefined {
  const record = entry as { message?: { usage?: Record<string, unknown> }; usage?: Record<string, unknown> }
  const usage = record.message?.usage ?? record.usage
  if (!usage || typeof usage !== 'object') return undefined

  const inputTokens = toNumber(usage.input_tokens) + toNumber(usage.cache_creation_input_tokens) + toNumber(usage.cache_read_input_tokens)
  const outputTokens = toNumber(usage.output_tokens)
  const totalTokens = inputTokens + outputTokens
  if (totalTokens <= 0) return undefined
  return {
    inputTokens,
    outputTokens,
    totalTokens,
    contextTokens: inputTokens
  }
}

function parseTranscriptEntry(entry: unknown): ParsedTranscriptEntry | undefined {
  const record = entry as { timestamp?: string; uuid?: string; parentUuid?: string }
  const timestamp = record.timestamp ? new Date(record.timestamp) : undefined
  const timestampMs = timestamp && Number.isFinite(timestamp.getTime()) ? timestamp.getTime() : 0
  const usage = readUsageFromEntry(entry)
  if (!usage && !record.uuid) return undefined
  return {
    usage,
    timestampMs,
    localDate: timestamp ? formatLocalDate(timestamp) : undefined,
    uuid: typeof record.uuid === 'string' ? record.uuid : undefined,
    parentUuid: typeof record.parentUuid === 'string' ? record.parentUuid : undefined
  }
}

function collectTranscriptEntries(file: string): ParsedTranscriptEntry[] {
  let text = ''
  try {
    text = readFileTail(file)
  } catch {
    return []
  }

  const entries: ParsedTranscriptEntry[] = []
  text.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    try {
      const entry = parseTranscriptEntry(JSON.parse(trimmed))
      if (entry) entries.push(entry)
    } catch {
      // 忽略半写入或损坏的 JSONL 行。
    }
  })
  return entries
}

function latestConversationEntries(entries: ParsedTranscriptEntry[]): ParsedTranscriptEntry[] {
  const withUsage = entries.filter((entry) => entry.usage)
  if (!withUsage.length) return []

  const byUuid = new Map<string, ParsedTranscriptEntry>()
  entries.forEach((entry) => {
    if (entry.uuid) byUuid.set(entry.uuid, entry)
  })

  const latest = withUsage.reduce((current, entry) => entry.timestampMs >= current.timestampMs ? entry : current, withUsage[0])
  const conversation = new Set<ParsedTranscriptEntry>()
  let cursor: ParsedTranscriptEntry | undefined = latest
  while (cursor && !conversation.has(cursor)) {
    conversation.add(cursor)
    cursor = cursor.parentUuid ? byUuid.get(cursor.parentUuid) : undefined
  }

  return Array.from(conversation).sort((a, b) => a.timestampMs - b.timestampMs)
}

function summarizeUsageFromFiles(settings: MonitorSettings, files: string[], source: string): UsageSummary {
  const today = formatLocalDate(new Date())
  let todayInputTokens = 0
  let todayOutputTokens = 0
  let latestContextTokens = 0
  let latestTimestamp = 0
  let transcriptPath: string | undefined

  files.forEach((file) => {
    const entries = collectTranscriptEntries(file)
    entries.forEach((entry) => {
      const usage = entry.usage
      if (!usage) return
      if (entry.localDate === today) {
        todayInputTokens += usage.inputTokens
        todayOutputTokens += usage.outputTokens
      }
    })

    const conversationEntries = latestConversationEntries(entries)
    const conversationInputTokens = conversationEntries.reduce((sum, entry) => sum + (entry.usage?.contextTokens ?? 0), 0)
    const conversationLatestTimestamp = conversationEntries.reduce((latest, entry) => Math.max(latest, entry.timestampMs), 0)
    if (conversationInputTokens > 0 && conversationLatestTimestamp >= latestTimestamp) {
      latestTimestamp = conversationLatestTimestamp
      latestContextTokens = conversationInputTokens + CLAUDE_CONTEXT_SYSTEM_OVERHEAD
      transcriptPath = file
    }
  })

  const contextTotal = Math.max(1, settings.contextTotalTokens || DEFAULT_CONTEXT_TOTAL)
  const todayTotalTokens = todayInputTokens + todayOutputTokens
  return {
    transcriptPath,
    contextUsage: latestContextTokens > 0
      ? {
          percent: Math.max(0, Math.min(100, Math.round((latestContextTokens / contextTotal) * 100))),
          usedTokens: Math.round(latestContextTokens),
          maxTokens: contextTotal,
          source,
          updatedAt: Date.now()
        }
      : undefined,
    todayTokens: todayTotalTokens > 0
      ? {
          inputTokens: Math.round(todayInputTokens),
          outputTokens: Math.round(todayOutputTokens),
          totalTokens: Math.round(todayTotalTokens),
          source,
          date: today
        }
      : undefined
  }
}

function buildLocalUsageSnapshot(settings: MonitorSettings): UsageSummary {
  const root = path.join(os.homedir(), '.claude', 'projects')
  if (!fs.existsSync(root)) return {}
  return summarizeUsageFromFiles(settings, listTranscriptFiles(root), '本地 Claude Code 记录估算')
}

function findTerminalTranscriptFiles(target: MonitorTerminalTarget): string[] {
  const root = path.join(os.homedir(), '.claude', 'projects')
  if (!fs.existsSync(root)) return []

  const projectDirs = target.cwd ? transcriptProjectCandidates(target.cwd).map((name) => path.join(root, name)).filter((dir) => fs.existsSync(dir)) : []
  const files = projectDirs.length ? projectDirs.flatMap((dir) => listTranscriptFiles(dir)) : listTranscriptFiles(root)
  const detectedAt = target.detectedAt ?? 0
  if (!detectedAt) return files.slice(0, 8)

  const afterDetected = files.filter((file) => {
    try {
      return fs.statSync(file).mtimeMs >= detectedAt - 5 * 60 * 1000
    } catch {
      return false
    }
  })
  return (afterDetected.length ? afterDetected : files).slice(0, 8)
}

function buildTerminalUsageSnapshot(settings: MonitorSettings, target: MonitorTerminalTarget): UsageSummary {
  if (!target.claudeRunning) return {}
  const summary = summarizeUsageFromFiles(settings, findTerminalTranscriptFiles(target), '当前终端 Claude Code 记录估算')
  if (target.contextPercent !== undefined && Number.isFinite(target.contextPercent)) {
    const contextTotal = Math.max(1, settings.contextTotalTokens || DEFAULT_CONTEXT_TOTAL)
    summary.contextUsage = {
      percent: Math.max(0, Math.min(100, Math.round(target.contextPercent))),
      usedTokens: Math.round((Math.max(0, Math.min(100, target.contextPercent)) / 100) * contextTotal),
      maxTokens: contextTotal,
      source: '终端 Claude UI 实时读取',
      updatedAt: Date.now()
    }
  }
  return summary
}

export class MonitorService {
  private timer?: NodeJS.Timeout

  start(notify?: (snapshot: MonitorSnapshot) => void): void {
    this.stop()
    const settings = getMonitorSettings()
    if (!settings.enabled) return
    const interval = Math.max(1, settings.intervalMinutes) * 60 * 1000
    this.timer = setInterval(() => {
      this.refresh().then((snapshot) => notify?.(snapshot)).catch((error) => console.error('monitor refresh failed', error))
    }, interval)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }

  getSnapshot(target?: MonitorTerminalTarget): MonitorSnapshot {
    const settings = getMonitorSettings()
    if (target && !target.claudeRunning) return noClaudeSnapshot(target)
    const snapshot = settings.snapshot ?? defaultSnapshot(settings)
    if (target) {
      const localUsage = buildTerminalUsageSnapshot(settings, target)
      return {
        ...snapshot,
        terminal: {
          terminalId: target.terminalId,
          title: target.title,
          claudeRunning: true,
          transcriptPath: localUsage.transcriptPath ?? snapshot.terminal?.transcriptPath,
          message: localUsage.contextUsage || localUsage.todayTokens ? undefined : '已检测到 Claude Code，等待本地记录写入 usage。'
        },
        contextUsage: localUsage.contextUsage ?? snapshot.contextUsage,
        todayTokens: localUsage.todayTokens ?? snapshot.todayTokens,
        mimoBalance: snapshot.mimoBalance
      }
    }
    return snapshot
  }

  async refresh(webContents?: WebContents, target?: MonitorTerminalTarget): Promise<MonitorSnapshot> {
    const settings = getMonitorSettings()
    if (target && !target.claudeRunning) {
      const snapshot = noClaudeSnapshot(target)
      if (webContents) sendToRenderer(webContents, 'monitor:snapshot', snapshot)
      return snapshot
    }

    const localUsage = target ? buildTerminalUsageSnapshot(settings, target) : buildLocalUsageSnapshot(settings)

    // 并行查询 Claude 中转站余额和 MiMo 余额
    const mimoPromise = settings.mimoEnabled ? this.queryMimoBalance(settings) : Promise.resolve(settings.snapshot?.mimoBalance)

    if (!settings.baseUrl.trim() || !settings.templateCode.trim()) {
      const fallback = defaultSnapshot(settings)
      const mimoBalance = await mimoPromise
      const snapshot = saveMonitorSnapshot({
        terminal: target
          ? {
              terminalId: target.terminalId,
              title: target.title,
              claudeRunning: true,
              transcriptPath: localUsage.transcriptPath,
              message: localUsage.contextUsage || localUsage.todayTokens ? undefined : '已检测到 Claude Code，等待本地记录写入 usage。'
            }
          : undefined,
        contextUsage: localUsage.contextUsage ?? fallback.contextUsage,
        todayTokens: localUsage.todayTokens ?? fallback.todayTokens,
        balance: {
          isValid: false,
          invalidMessage: '请先配置中转站查询模板。',
          source: '中转站查询',
          updatedAt: Date.now()
        },
        mimoBalance
      })
      if (webContents) sendToRenderer(webContents, 'monitor:snapshot', snapshot)
      return snapshot
    }

    try {
      const [balance, mimoBalance] = await Promise.all([this.queryBalance(settings), mimoPromise])
      const fallback = defaultSnapshot(settings)
      const snapshot = saveMonitorSnapshot({
        terminal: target
          ? {
              terminalId: target.terminalId,
              title: target.title,
              claudeRunning: true,
              transcriptPath: localUsage.transcriptPath,
              message: localUsage.contextUsage || localUsage.todayTokens ? undefined : '已检测到 Claude Code，等待本地记录写入 usage。'
            }
          : undefined,
        contextUsage: localUsage.contextUsage ?? buildContextUsage(balance, settings) ?? fallback.contextUsage,
        todayTokens: localUsage.todayTokens ?? buildTodayTokens(balance) ?? fallback.todayTokens,
        balance: {
          ...balance,
          source: '中转站查询',
          updatedAt: Date.now()
        },
        mimoBalance
      })
      if (webContents) sendToRenderer(webContents, 'monitor:snapshot', snapshot)
      return snapshot
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const mimoBalance = await mimoPromise
      const snapshot = saveMonitorSnapshot({
        terminal: target
          ? {
              terminalId: target.terminalId,
              title: target.title,
              claudeRunning: true,
              transcriptPath: localUsage.transcriptPath,
              message: localUsage.contextUsage || localUsage.todayTokens ? undefined : '已检测到 Claude Code，等待本地记录写入 usage。'
            }
          : undefined,
        contextUsage: localUsage.contextUsage ?? defaultSnapshot(settings).contextUsage,
        todayTokens: localUsage.todayTokens ?? defaultSnapshot(settings).todayTokens,
        balance: {
          ...(settings.snapshot?.balance ?? { isValid: false }),
          isValid: false,
          invalidMessage: message,
          source: '中转站查询',
          updatedAt: Date.now()
        },
        mimoBalance
      })
      if (webContents) {
        sendToRenderer(webContents, 'monitor:snapshot', snapshot)
        sendToRenderer(webContents, 'monitor:error', { message })
      }
      return snapshot
    }
  }

  async test(settings: MonitorSettings): Promise<MonitorSnapshot> {
    const mimoPromise = settings.mimoEnabled ? this.queryMimoBalance(settings) : Promise.resolve(undefined)
    try {
      const [balance, mimoBalance] = await Promise.all([this.queryBalance(settings), mimoPromise])
      const localUsage = buildLocalUsageSnapshot(settings)
      return {
        contextUsage: localUsage.contextUsage ?? buildContextUsage(balance, settings),
        todayTokens: localUsage.todayTokens ?? buildTodayTokens(balance),
        balance: {
          ...balance,
          source: '测试查询',
          updatedAt: Date.now()
        },
        mimoBalance
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const localUsage = buildLocalUsageSnapshot(settings)
      const mimoBalance = await mimoPromise
      return {
        contextUsage: localUsage.contextUsage ?? defaultSnapshot(settings).contextUsage,
        todayTokens: localUsage.todayTokens ?? defaultSnapshot(settings).todayTokens,
        balance: {
          isValid: false,
          invalidMessage: message,
          source: '测试查询',
          updatedAt: Date.now()
        },
        mimoBalance
      }
    }
  }

  private async queryBalance(settings: MonitorSettings): Promise<MonitorBalanceResult> {
    const parsed = parseTemplate(settings.templateCode)
    const request = parsed.request!
    const url = replaceVariables(request.url, settings)
    const method = request.method ?? 'GET'
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), settings.timeoutMs || DEFAULT_TIMEOUT_MS)
    try {
      const response = await fetch(url, {
        method,
        headers: normalizeHeaders(request.headers, settings),
        body: typeof request.body === 'string' ? replaceVariables(request.body, settings) : request.body ? JSON.stringify(request.body) : undefined,
        signal: controller.signal
      })
      const text = await response.text()
      let data: unknown = text
      try {
        data = text ? JSON.parse(text) : {}
      } catch {
        data = text
      }
      if (!response.ok) {
        const hint = response.status === 404
          ? '接口不存在，请检查”中转站请求地址”和模板里的 request.url。通常 baseUrl 填中转站根地址，模板里再拼接 /v1/usage；如果 baseUrl 已经包含 /v1/usage，模板 url 就应直接写 “{{baseUrl}}”。'
          : '请求失败，请检查地址、API Key、请求方法和模板。'
        throw new Error(`HTTP ${response.status}: ${typeof data === 'string' ? data : JSON.stringify(data)}\n${hint}`)
      }
      return runExtractor(parsed.extractor!, data)
    } finally {
      clearTimeout(timeout)
    }
  }

  async queryMimoBalance(settings: MonitorSettings): Promise<MonitorSnapshot['mimoBalance']> {
    const baseUrl = settings.mimoBaseUrl.replace(/\/+$/, '')
    const apiKey = settings.mimoApiKey
    if (!baseUrl || !apiKey) {
      return { isValid: false, invalidMessage: '请先配置 MiMo 的 API 地址和 Key。', source: 'MiMo 余额查询', updatedAt: Date.now() }
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), settings.timeoutMs || DEFAULT_TIMEOUT_MS)
    try {
      const response = await fetch(`${baseUrl}/v1/user/info`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal
      })
      const text = await response.text()
      let data: Record<string, unknown> = {}
      try {
        data = text ? JSON.parse(text) : {}
      } catch {
        throw new Error(`响应不是有效 JSON: ${text.slice(0, 200)}`)
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${JSON.stringify(data)}`)
      }

      // 兼容多种返回格式
      const info = (data.data ?? data) as Record<string, unknown>
      const remaining = info.balance ?? info.remaining ?? info.creditBalance ?? info.total_credits
      const totalCredits = info.totalCredits ?? info.total_credits ?? info.total_balance
      const usedCredits = info.usedCredits ?? info.used_credits ?? info.used_balance
      const unit = (info.unit ?? info.currency ?? 'CNY') as string

      return {
        remaining: remaining !== undefined ? String(remaining) : undefined,
        unit,
        totalCredits: totalCredits !== undefined ? String(totalCredits) : undefined,
        usedCredits: usedCredits !== undefined ? String(usedCredits) : undefined,
        isValid: true,
        source: 'MiMo 余额查询',
        updatedAt: Date.now()
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { isValid: false, invalidMessage: message, source: 'MiMo 余额查询', updatedAt: Date.now() }
    } finally {
      clearTimeout(timeout)
    }
  }
}
