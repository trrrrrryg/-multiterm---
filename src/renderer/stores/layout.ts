import { create } from 'zustand'
import type { LayoutMode } from '../../shared/types'

interface LayoutState {
  mode: LayoutMode
  focusedTerminalId?: string
  sidebarCollapsed: boolean
  setMode: (mode: LayoutMode) => void
  toggleMode: () => void
  setFocusedTerminalId: (id?: string) => void
  toggleSidebar: () => void
}

export const useLayoutStore = create<LayoutState>((set) => ({
  mode: 'single',
  focusedTerminalId: undefined,
  sidebarCollapsed: false,
  setMode: (mode) => set({ mode, focusedTerminalId: undefined }),
  toggleMode: () => set((state) => ({ mode: state.mode === 'single' ? 'tile' : 'single', focusedTerminalId: undefined })),
  setFocusedTerminalId: (id) => set({ focusedTerminalId: id }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }))
}))
