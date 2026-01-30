import { create } from 'zustand'

interface AppState {
  activeModuleId: string
  viewMode: 'compact' | 'expanded'
  setActiveModule: (id: string) => void
  setViewMode: (mode: 'compact' | 'expanded') => void
}

export const useAppStore = create<AppState>((set) => ({
  activeModuleId: 'chat', // Default to chat
  viewMode: 'compact',
  setActiveModule: (id) => set({ activeModuleId: id }),
  setViewMode: (mode) => set({ viewMode: mode }),
}))
