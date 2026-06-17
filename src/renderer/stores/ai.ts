import { create } from 'zustand'
import type { AiConversation, AiSettings } from '../../shared/types'

interface AiState {
  settings?: AiSettings
  conversations: AiConversation[]
  activeConversation?: AiConversation
  draft: string
  streamingRequestId?: string
  streamingConversationId?: string
  streamingContent: string
  error?: string
  errorConversationId?: string
  setSettings: (settings: AiSettings) => void
  setConversations: (conversations: AiConversation[]) => void
  setActiveConversation: (conversation?: AiConversation) => void
  setDraft: (draft: string) => void
  startStreaming: (requestId: string, conversationId: string) => void
  appendDelta: (delta: string) => void
  finishStreaming: () => void
  setError: (error?: string, conversationId?: string) => void
}

export const useAiStore = create<AiState>((set) => ({
  conversations: [],
  draft: '',
  streamingContent: '',
  setSettings: (settings) => set({ settings }),
  setConversations: (conversations) => set({ conversations }),
  setActiveConversation: (activeConversation) => set({ activeConversation }),
  setDraft: (draft) => set({ draft }),
  startStreaming: (streamingRequestId, streamingConversationId) => set({
    streamingRequestId,
    streamingConversationId,
    streamingContent: '',
    error: undefined,
    errorConversationId: undefined
  }),
  appendDelta: (delta) => set((state) => ({ streamingContent: state.streamingContent + delta })),
  finishStreaming: () => set({ streamingRequestId: undefined, streamingConversationId: undefined, streamingContent: '' }),
  setError: (error, errorConversationId) => set({
    error,
    errorConversationId,
    streamingRequestId: undefined,
    streamingConversationId: undefined,
    streamingContent: ''
  })
}))
