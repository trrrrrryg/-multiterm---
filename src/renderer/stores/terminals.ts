import { create } from 'zustand'
import type { TerminalSession } from '../../shared/types'

interface TerminalState {
  sessions: TerminalSession[]
  activeTerminalId?: string
  setSessions: (sessions: TerminalSession[]) => void
  addSession: (session: TerminalSession) => void
  removeSession: (id: string) => void
  updateSession: (id: string, patch: Partial<TerminalSession>) => void
  setActiveTerminalId: (id?: string) => void
}

export const useTerminalStore = create<TerminalState>((set) => ({
  sessions: [],
  activeTerminalId: undefined,
  setSessions: (sessions) => set((state) => ({ sessions, activeTerminalId: state.activeTerminalId ?? sessions[0]?.id })),
  addSession: (session) => set((state) => ({ sessions: [...state.sessions, session], activeTerminalId: session.id })),
  removeSession: (id) => set((state) => {
    const sessions = state.sessions.filter((item) => item.id !== id)
    const activeTerminalId = state.activeTerminalId === id ? sessions[0]?.id : state.activeTerminalId
    return { sessions, activeTerminalId }
  }),
  updateSession: (id, patch) => set((state) => ({
    sessions: state.sessions.map((item) => (item.id === id ? { ...item, ...patch } : item))
  })),
  setActiveTerminalId: (id) => set({ activeTerminalId: id })
}))
