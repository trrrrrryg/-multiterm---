import type { MultiTermApi } from '../shared/types'

declare global {
  interface Window {
    multiterm: MultiTermApi
  }
}

export {}
