import { ChevronDown, ChevronRight, Edit3, Folder, FolderPlus, Plus, Search, Send, TerminalSquare, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CommandGroup, CommandItem } from '../../shared/types'
import type { Translation } from '../i18n'
import { serializeCommandLibrary, useCommandStore } from '../stores/commands'

interface CommandLibraryProps {
  t: Translation
  onSendCommand: (content: string) => void
}

type AddTarget = { type: 'root' } | { type: 'folder'; groupId: string }

function fillPlaceholders(content: string, t: Translation): string | undefined {
  const names = Array.from(new Set(Array.from(content.matchAll(/\{\{\s*([\w一-龥-]+)\s*\}\}/g)).map((match) => match[1])))
  let next = content
  for (const name of names) {
    const value = window.prompt(t.placeholderPrompt(name))
    if (value === null) return undefined
    next = next.replace(new RegExp(`\{\{\s*${name}\s*\}\}`, 'g'), value)
  }
  return next
}

export default function CommandLibrary({ t, onSendCommand }: CommandLibraryProps): JSX.Element {
  const { groups, commands, query, setQuery, addCommand, updateCommand, addGroup, updateGroup, removeGroups } = useCommandStore()
  const [showAddMenu, setShowAddMenu] = useState(false)
  const [commandDialogTarget, setCommandDialogTarget] = useState<AddTarget | undefined>()
  const [groupDialogParentId, setGroupDialogParentId] = useState<string | null | undefined>()
  const [editingCommandId, setEditingCommandId] = useState<string | undefined>()
  const [newCommandTitle, setNewCommandTitle] = useState('')
  const [newCommandContent, setNewCommandContent] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [draggingCommandId, setDraggingCommandId] = useState<string | undefined>()
  const [dragOverGroupId, setDragOverGroupId] = useState<string | undefined>()

  const q = query.trim().toLowerCase()

  const childGroupsByParent = useMemo(() => {
    const next = new Map<string | undefined, CommandGroup[]>()
    groups.forEach((group) => {
      const key = group.parentId
      next.set(key, [...(next.get(key) ?? []), group])
    })
    return next
  }, [groups])

  const commandsByGroup = useMemo(() => {
    const next = new Map<string, CommandItem[]>()
    commands.forEach((command) => {
      next.set(command.groupId, [...(next.get(command.groupId) ?? []), command])
    })
    return next
  }, [commands])

  const groupOptions = useMemo(() => flattenGroups(childGroupsByParent), [childGroupsByParent])

  const persist = async (nextCommands = commands, nextGroups = groups) => {
    await window.multiterm.storage.saveCommands(serializeCommandLibrary({ commands: nextCommands, groups: nextGroups }))
  }

  const openCommandDialog = (target: AddTarget = { type: 'root' }) => {
    setEditingCommandId(undefined)
    setNewCommandTitle('')
    setNewCommandContent('')
    setSelectedGroupId(target.type === 'folder' ? target.groupId : '')
    setCommandDialogTarget(target)
    setShowAddMenu(false)
  }

  const openEditCommandDialog = (command: CommandItem) => {
    setEditingCommandId(command.id)
    setNewCommandTitle(command.title)
    setNewCommandContent(command.content)
    setSelectedGroupId(command.groupId)
    setCommandDialogTarget(command.groupId ? { type: 'folder', groupId: command.groupId } : { type: 'root' })
  }

  const closeCommandDialog = () => {
    setCommandDialogTarget(undefined)
    setEditingCommandId(undefined)
  }

  const saveCommand = async () => {
    const title = newCommandTitle.trim()
    const content = newCommandContent.trim()
    if (!title || !content) return

    if (editingCommandId) {
      const patch: Partial<CommandItem> = { title, content, groupId: selectedGroupId }
      updateCommand(editingCommandId, patch)
      await persist(commands.map((item) => (item.id === editingCommandId ? { ...item, ...patch } : item)))
      closeCommandDialog()
      return
    }

    const command: CommandItem = {
      id: crypto.randomUUID(),
      title,
      content,
      groupId: selectedGroupId
    }
    addCommand(command)
    await persist([...commands, command])
    closeCommandDialog()
  }

  const deleteCommand = async (command: CommandItem) => {
    if (!window.confirm(`确认删除指令“${command.title}”吗？`)) return
    useCommandStore.getState().removeCommand(command.id)
    await persist(commands.filter((item) => item.id !== command.id))
  }

  const openGroupDialog = (parentId?: string) => {
    setNewGroupName('')
    setGroupDialogParentId(parentId ?? null)
    setShowAddMenu(false)
  }

  const closeGroupDialog = () => {
    setGroupDialogParentId(undefined)
    setNewGroupName('')
  }

  const createGroup = async () => {
    const name = newGroupName.trim()
    if (!name) return
    const parentId = groupDialogParentId ?? undefined
    const group: CommandGroup = { id: crypto.randomUUID(), name, parentId }
    addGroup(group)
    if (parentId) setExpandedGroups((current) => ({ ...current, [parentId]: true }))
    await persist(commands, [...groups, group])
    closeGroupDialog()
  }

  const renameGroup = async (group: CommandGroup) => {
    const name = window.prompt(t.groupName, group.name)
    if (!name?.trim()) return
    updateGroup(group.id, { name: name.trim() })
    await persist(commands, groups.map((item) => (item.id === group.id ? { ...item, name: name.trim() } : item)))
  }

  const deleteGroup = async (group: CommandGroup) => {
    const groupIds = collectGroupIds(group.id, childGroupsByParent)
    const commandCount = commands.filter((item) => groupIds.includes(item.groupId)).length
    const groupCount = groupIds.length
    const message = `确认删除文件夹“${group.name}”吗？这会同时删除 ${groupCount} 个文件夹和 ${commandCount} 条指令。`
    if (!window.confirm(message)) return

    removeGroups(groupIds)
    await persist(
      commands.filter((item) => !groupIds.includes(item.groupId)),
      groups.filter((item) => !groupIds.includes(item.id))
    )
  }

  const moveCommand = async (commandId: string, groupId: string) => {
    const command = commands.find((item) => item.id === commandId)
    if (!command || command.groupId === groupId) return
    updateCommand(commandId, { groupId })
    await persist(commands.map((item) => (item.id === commandId ? { ...item, groupId } : item)))
  }

  const send = (content: string) => {
    const filled = fillPlaceholders(content, t)
    if (filled !== undefined) onSendCommand(filled)
  }

  const matchesCommand = (item: CommandItem) => {
    if (!q) return true
    return [item.title, item.content, item.description].filter(Boolean).some((text) => text!.toLowerCase().includes(q))
  }

  const groupContainsMatch = (group: CommandGroup): boolean => {
    if (!q) return true
    if (group.name.toLowerCase().includes(q)) return true
    if ((commandsByGroup.get(group.id) ?? []).some(matchesCommand)) return true
    return (childGroupsByParent.get(group.id) ?? []).some(groupContainsMatch)
  }

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((current) => ({ ...current, [groupId]: !(current[groupId] ?? true) }))
  }

  const renderCommand = (item: CommandItem, compact = false) => {
    if (!matchesCommand(item)) return null
    return (
      <div
        key={item.id}
        draggable
        onDragStart={() => setDraggingCommandId(item.id)}
        onDragEnd={() => {
          setDraggingCommandId(undefined)
          setDragOverGroupId(undefined)
        }}
        className={`theme-card group cursor-grab rounded-xl border p-2.5 text-left shadow-sm transition active:cursor-grabbing ${compact ? 'ml-5' : ''}`}
        onDoubleClick={() => send(item.content)}
      >
        <div className="theme-text flex items-center justify-between gap-2 text-sm font-semibold">
          <span className="truncate">{item.title}</span>
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
            <button className="icon-btn h-6 w-6" title="发送" onClick={(event) => {
              event.stopPropagation()
              send(item.content)
            }}>
              <Send size={13} className="text-[#86ad73]" />
            </button>
            <button className="icon-btn h-6 w-6" title="修改" onClick={(event) => {
              event.stopPropagation()
              openEditCommandDialog(item)
            }}>
              <Edit3 size={13} className="text-[#8eb8a6]" />
            </button>
            <button className="icon-btn h-6 w-6" title="删除" onClick={(event) => {
              event.stopPropagation()
              deleteCommand(item).catch(console.error)
            }}>
              <Trash2 size={13} className="text-[#c86f5d]" />
            </button>
          </div>
        </div>
        <code className="theme-muted mt-1 block truncate text-xs">{item.content}</code>
      </div>
    )
  }

  const renderGroup = (group: CommandGroup, depth = 0): JSX.Element | null => {
    if (!groupContainsMatch(group)) return null

    const isExpanded = q ? true : expandedGroups[group.id] ?? false
    const childGroups = childGroupsByParent.get(group.id) ?? []
    const groupCommands = commandsByGroup.get(group.id) ?? []
    const visibleCommands = groupCommands.filter(matchesCommand)
    const isDragOver = dragOverGroupId === group.id

    return (
      <div key={group.id} className="mb-1.5" style={{ paddingLeft: depth ? 12 : 0 }}>
        <div
          className={`theme-accent group flex items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-bold transition ${isDragOver ? 'theme-active' : 'border-transparent hover:bg-[var(--surface-hover)]'}`}
          onDragOver={(event) => {
            if (!draggingCommandId) return
            event.preventDefault()
            setDragOverGroupId(group.id)
          }}
          onDragLeave={() => setDragOverGroupId(undefined)}
          onDrop={(event) => {
            event.preventDefault()
            if (draggingCommandId) moveCommand(draggingCommandId, group.id).catch(console.error)
            setDragOverGroupId(undefined)
          }}
        >
          <button className="icon-btn h-6 w-6" onClick={() => toggleGroup(group.id)}>
            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          <Folder size={14} className="shrink-0 text-[#86ad73]" />
          <button className="min-w-0 flex-1 truncate text-left" onDoubleClick={() => renameGroup(group)}>{group.name}</button>
          <button className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100" title={t.addCommand} onClick={() => openCommandDialog({ type: 'folder', groupId: group.id })}>
            <TerminalSquare size={13} />
          </button>
          <button className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100" title={t.addGroup} onClick={() => openGroupDialog(group.id)}>
            <FolderPlus size={13} />
          </button>
          <button className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100" title="删除文件夹" onClick={() => deleteGroup(group).catch(console.error)}>
            <Trash2 size={13} className="text-[#c86f5d]" />
          </button>
        </div>

        {isExpanded ? (
          <div className="mt-1 space-y-1.5">
            {childGroups.map((child) => renderGroup(child, depth + 1))}
            {visibleCommands.map((item) => renderCommand(item, depth > 0))}
          </div>
        ) : null}
      </div>
    )
  }

  const rootGroups = childGroupsByParent.get(undefined) ?? []
  const rootCommands = commands.filter((command) => !command.groupId || !groups.some((group) => group.id === command.groupId))

  return (
    <section className="cjk-font flex min-h-0 flex-1 flex-col">
      <div className="theme-text relative flex items-center justify-between px-4 py-3 text-sm font-bold">
        <span>{t.commandLibrary}</span>
        <button className="icon-btn" title={t.addCommand} onClick={() => setShowAddMenu((current) => !current)}><Plus size={14} /></button>
        {showAddMenu ? (
          <div className="absolute right-3 top-10 z-20 w-36 rounded-2xl theme-dialog border p-1.5 text-sm shadow-xl shadow-[#8fb77b]/20">
            <button className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--surface-hover)]" onClick={() => openCommandDialog()}>
              <TerminalSquare size={14} /> {t.addCommand}
            </button>
            <button className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--surface-hover)]" onClick={() => openGroupDialog()}>
              <FolderPlus size={14} /> {t.addGroup}
            </button>
          </div>
        ) : null}
      </div>
      <div className="relative px-3 pb-3">
        <Search className="theme-soft pointer-events-none absolute left-5 top-2.5" size={14} />
        <input className="input pl-8" placeholder={t.searchCommands} value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="simple-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <div className="space-y-1.5">
          {rootGroups.map((group) => renderGroup(group))}
          {rootCommands.map((item) => renderCommand(item))}
        </div>
      </div>

      {groupDialogParentId !== undefined ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center theme-overlay p-6 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[2rem] theme-dialog border p-4 shadow-2xl shadow-black/20">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-black theme-text">{t.addGroup}</h2>
              <button className="icon-btn" onClick={closeGroupDialog}>×</button>
            </div>
            <div className="mb-4 block text-xs font-bold theme-accent">
              {t.groupName}
              <input className="input mt-1" value={newGroupName} onChange={(event) => setNewGroupName(event.target.value)} autoFocus />
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={closeGroupDialog}>{settingsCancelLabel(t)}</button>
              <button className="btn-primary" disabled={!newGroupName.trim()} onClick={createGroup}>
                <FolderPlus size={15} /> {t.addGroup}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {commandDialogTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center theme-overlay p-6 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-[2rem] theme-dialog border p-4 shadow-2xl shadow-black/20">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-black theme-text">{editingCommandId ? '修改指令' : t.addCommand}</h2>
              <button className="icon-btn" onClick={closeCommandDialog}>×</button>
            </div>
            <div className="mb-3 block text-xs font-bold theme-accent">
              {t.commandTitle}
              <input className="input mt-1" value={newCommandTitle} onChange={(event) => setNewCommandTitle(event.target.value)} />
            </div>
            <div className="mb-3 block text-xs font-bold theme-accent">
              保存位置
              <select className="input mt-1" value={selectedGroupId} onChange={(event) => setSelectedGroupId(event.target.value)}>
                <option value="">指令库根目录</option>
                {groupOptions.map((option) => (
                  <option key={option.group.id} value={option.group.id}>{option.label}</option>
                ))}
              </select>
            </div>
            <label className="block text-xs font-bold theme-accent">
              {t.commandContent}
              <textarea
                className="mt-1 h-48 w-full resize-none rounded-2xl border border-[var(--border)] bg-[#050505] px-3 py-2 font-mono text-sm leading-5 text-[#e7f3df] shadow-inner shadow-black/25 outline-none transition placeholder:text-[#9f876f] focus:border-[var(--border-strong)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                value={newCommandContent}
                onChange={(event) => setNewCommandContent(event.target.value)}
                placeholder={window.multiterm.platform === 'win32' ? 'Get-ChildItem' : 'ls -la'}
                spellCheck={false}
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secondary" onClick={closeCommandDialog}>{settingsCancelLabel(t)}</button>
              <button className="btn-primary" disabled={!newCommandTitle.trim() || !newCommandContent.trim()} onClick={saveCommand}>
                <Plus size={15} /> {editingCommandId ? '保存修改' : t.addCommand}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

function collectGroupIds(groupId: string, groupsByParent: Map<string | undefined, CommandGroup[]>): string[] {
  const childIds = (groupsByParent.get(groupId) ?? []).flatMap((group) => collectGroupIds(group.id, groupsByParent))
  return [groupId, ...childIds]
}

function flattenGroups(groupsByParent: Map<string | undefined, CommandGroup[]>, parentId?: string, depth = 0): Array<{ group: CommandGroup; label: string }> {
  return (groupsByParent.get(parentId) ?? []).flatMap((group) => [
    { group, label: `${'　'.repeat(depth)}${depth ? '└ ' : ''}${group.name}` },
    ...flattenGroups(groupsByParent, group.id, depth + 1)
  ])
}

function settingsCancelLabel(t: Translation): string {
  return t.chinese === '中文' ? '取消' : 'Cancel'
}
