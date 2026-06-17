import { create } from 'zustand'
import type { CommandGroup, CommandItem, CommandLibraryData } from '../../shared/types'

interface CommandState extends CommandLibraryData {
  query: string
  setLibrary: (data: CommandLibraryData) => void
  setQuery: (query: string) => void
  addCommand: (command: CommandItem) => void
  updateCommand: (id: string, patch: Partial<CommandItem>) => void
  removeCommand: (id: string) => void
  addGroup: (group: CommandGroup) => void
  updateGroup: (id: string, patch: Partial<CommandGroup>) => void
  removeGroups: (ids: string[]) => void
}

export const useCommandStore = create<CommandState>((set) => ({
  groups: [],
  commands: [],
  query: '',
  setLibrary: (data) => set(data),
  setQuery: (query) => set({ query }),
  addCommand: (command) => set((state) => ({ commands: [...state.commands, command] })),
  updateCommand: (id, patch) => set((state) => ({
    commands: state.commands.map((item) => (item.id === id ? { ...item, ...patch } : item))
  })),
  removeCommand: (id) => set((state) => ({ commands: state.commands.filter((item) => item.id !== id) })),
  addGroup: (group) => set((state) => ({ groups: [...state.groups, group] })),
  updateGroup: (id, patch) => set((state) => ({
    groups: state.groups.map((item) => (item.id === id ? { ...item, ...patch } : item))
  })),
  removeGroups: (ids) => set((state) => ({
    groups: state.groups.filter((item) => !ids.includes(item.id)),
    commands: state.commands.filter((item) => !ids.includes(item.groupId))
  }))
}))

export function serializeCommandLibrary(state: Pick<CommandState, 'groups' | 'commands'>): CommandLibraryData {
  return { groups: state.groups, commands: state.commands }
}
