import type { WebContents } from 'electron'
import type { AiConversation, AiMessage, AiModelProfile, AiProfileTestResult, AiSendRequest, AiSendStarted } from '../shared/types'
import { getAiConversation, getAiSettings, newAiConversation, saveAiConversation } from './storage'

export const AI_TERMINAL_ONLY_REFUSAL = '我只能回答与终端命令、Shell、脚本执行、开发环境操作相关的问题。'

const SYSTEM_PROMPT = `${AI_TERMINAL_ONLY_REFUSAL}\n你是 MultiTerm 的终端命令助手。只回答与终端命令、Shell、脚本执行、开发环境操作、开发工具命令、系统命令排错相关的问题。回答要简洁，优先给出可复制的命令，并在适合时使用三反引号代码块。遇到无关问题时只能回复固定内容：${AI_TERMINAL_ONLY_REFUSAL}`

const KEYWORDS = [
  'terminal', 'command', 'shell', 'bash', 'zsh', 'fish', 'powershell', 'pwsh', 'cmd', 'script', 'cli', 'path', 'env', 'environment variable',
  '终端', '命令', '脚本', '环境变量', '路径', '目录', '文件夹', '执行', '报错', '安装', '依赖', '端口', '进程', '服务',
  'git', 'npm', 'pnpm', 'yarn', 'node', 'python', 'pip', 'uv', 'docker', 'compose', 'kubectl', 'helm', 'ssh', 'scp', 'rsync', 'curl', 'wget',
  'ls', 'dir', 'cd', 'pwd', 'mkdir', 'rm', 'del', 'copy', 'cp', 'move', 'mv', 'cat', 'type', 'grep', 'find', 'sed', 'awk', 'chmod', 'chown',
  'tar', 'zip', 'unzip', 'ps', 'kill', 'taskkill', 'netstat', 'lsof', 'brew', 'apt', 'yum', 'dnf', 'winget', 'choco', 'systemctl', 'service',
  'journalctl', 'mysql', 'psql', 'sqlite', 'nginx', 'pm2', 'cargo', 'go', 'java', 'mvn', 'gradle'
]

const COMMAND_SHAPE = /(^|\n)\s*(\$|>|PS\s+[A-Z]:\\.*>|[A-Z]:\\.*>)\s*\S+/i
const FENCED_COMMAND = /```\s*(bash|sh|shell|powershell|ps1|cmd)\b/i

export function normalizeChatCompletionsUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''
  const withProtocol = /^[a-z]+:\/\//i.test(trimmed)
    ? trimmed
    : /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(trimmed)
      ? `http://${trimmed}`
      : `https://${trimmed}`
  const url = new URL(withProtocol)
  url.pathname = url.pathname.replace(/\/+$/, '')
  if (url.pathname.endsWith('/chat/completions')) return url.toString()
  if (url.hostname === 'api.openai.com' && (url.pathname === '' || url.pathname === '/')) {
    url.pathname = '/v1/chat/completions'
  } else {
    url.pathname = `${url.pathname}/chat/completions`.replace(/^\/\//, '/')
  }
  return url.toString()
}

export function isTerminalCommandRequest(input: string): boolean {
  const text = input.toLowerCase()
  if (COMMAND_SHAPE.test(input) || FENCED_COMMAND.test(input)) return true
  return KEYWORDS.some((keyword) => {
    const lower = keyword.toLowerCase()
    if (/^[a-z0-9 ]+$/.test(lower)) {
      return new RegExp(`(^|[^a-z0-9])${escapeRegExp(lower)}([^a-z0-9]|$)`, 'i').test(text)
    }
    return text.includes(lower)
  })
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createMessage(role: AiMessage['role'], content: string): AiMessage {
  return { id: crypto.randomUUID(), role, content, createdAt: Date.now() }
}

function titleFromContent(content: string): string {
  return content.trim().replace(/\s+/g, ' ').slice(0, 32) || '新对话'
}

function recentMessages(conversation: AiConversation): Array<{ role: AiMessage['role']; content: string }> {
  const selected: AiMessage[] = []
  let length = 0
  for (let index = conversation.messages.length - 1; index >= 0; index -= 1) {
    const message = conversation.messages[index]
    length += message.content.length
    if (selected.length >= 20 || length > 12000) break
    selected.unshift(message)
  }
  return selected.map(({ role, content }) => ({ role, content }))
}

function responseErrorText(status: number, body: string): string {
  const shortBody = body.trim().slice(0, 500)
  return shortBody ? `请求失败 (${status})：${shortBody}` : `请求失败 (${status})`
}

export class AiService {
  private abortControllers = new Map<string, AbortController>()

  async testProfile(profile: Pick<AiModelProfile, 'baseUrl' | 'apiKey' | 'model'>): Promise<AiProfileTestResult> {
    try {
      const url = normalizeChatCompletionsUrl(profile.baseUrl)
      if (!url || !profile.model.trim()) return { ok: false, message: '请填写 API URL 和模型名称。' }
      const response = await fetch(url, {
        method: 'POST',
        headers: this.headers(profile.apiKey),
        body: JSON.stringify({
          model: profile.model.trim(),
          messages: [{ role: 'user', content: '只回复 OK' }],
          stream: false
        })
      })
      if (!response.ok) return { ok: false, message: responseErrorText(response.status, await response.text()) }
      return { ok: true, message: '连接可用。' }
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : '测试失败。' }
    }
  }

  async sendMessage(request: AiSendRequest, webContents: WebContents): Promise<AiSendStarted> {
    const requestId = crypto.randomUUID()
    const content = request.content.trim()
    if (!content) throw new Error('请输入问题。')

    const settings = getAiSettings()
    const profileId = request.profileId ?? settings.activeProfileId
    const profile = settings.profiles.find((item) => item.id === profileId)
    if (!profile) throw new Error('请先在 AI 设置中应用一个模型。')

    const conversation = request.conversationId ? getAiConversation(request.conversationId) ?? newAiConversation() : newAiConversation()
    const userMessage = createMessage('user', content)
    const nextConversation: AiConversation = {
      ...conversation,
      title: conversation.messages.length ? conversation.title : titleFromContent(content),
      messages: [...conversation.messages, userMessage],
      updatedAt: Date.now()
    }
    saveAiConversation(nextConversation)

    const started: AiSendStarted = { requestId, conversationId: nextConversation.id, userMessage, blocked: !isTerminalCommandRequest(content) }
    if (started.blocked) {
      const assistantMessage = createMessage('assistant', AI_TERMINAL_ONLY_REFUSAL)
      saveAiConversation({ ...nextConversation, messages: [...nextConversation.messages, assistantMessage], updatedAt: Date.now() })
      queueMicrotask(() => this.sendToRenderer(webContents, 'ai:stream-done', { requestId, conversationId: nextConversation.id, assistantMessage }))
      return started
    }

    setTimeout(() => {
      this.streamChat(requestId, nextConversation, profile, webContents).catch((error) => {
        this.sendToRenderer(webContents, 'ai:stream-error', {
          requestId,
          conversationId: nextConversation.id,
          message: error instanceof Error ? error.message : 'AI 请求失败。'
        })
      })
    }, 0)
    return started
  }

  abort(requestId: string): void {
    this.abortControllers.get(requestId)?.abort()
    this.abortControllers.delete(requestId)
  }

  private sendToRenderer(webContents: WebContents, channel: string, payload: unknown): void {
    if (webContents.isDestroyed()) return
    try {
      webContents.send(channel, payload)
    } catch (error) {
      if (!webContents.isDestroyed()) console.error('AI stream send failed', error)
    }
  }

  private async streamChat(requestId: string, conversation: AiConversation, profile: AiModelProfile, webContents: WebContents): Promise<void> {
    const controller = new AbortController()
    this.abortControllers.set(requestId, controller)
    let assistantContent = ''
    try {
      const response = await fetch(normalizeChatCompletionsUrl(profile.baseUrl), {
        method: 'POST',
        headers: this.headers(profile.apiKey),
        signal: controller.signal,
        body: JSON.stringify({
          model: profile.model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            ...recentMessages(conversation)
          ],
          stream: true
        })
      })
      if (!response.ok) throw new Error(responseErrorText(response.status, await response.text()))
      if (!response.body) throw new Error('接口没有返回流式内容。')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split(/\r?\n/)
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (!data || data === '[DONE]') continue
          const parsed = JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> }
          const delta = parsed.choices?.[0]?.delta?.content
          if (!delta) continue
          assistantContent += delta
          this.sendToRenderer(webContents, 'ai:stream-delta', { requestId, conversationId: conversation.id, delta })
        }
      }

      const assistantMessage = createMessage('assistant', assistantContent || 'OK')
      saveAiConversation({ ...conversation, messages: [...conversation.messages, assistantMessage], updatedAt: Date.now() })
      this.sendToRenderer(webContents, 'ai:stream-done', { requestId, conversationId: conversation.id, assistantMessage })
    } catch (error) {
      if (controller.signal.aborted) {
        this.sendToRenderer(webContents, 'ai:stream-error', { requestId, conversationId: conversation.id, message: '请求已停止。' })
      } else {
        throw error
      }
    } finally {
      this.abortControllers.delete(requestId)
    }
  }

  private headers(apiKey: string): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`
    return headers
  }
}
