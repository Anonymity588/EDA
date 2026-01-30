import { create } from 'zustand';

export interface AppConfig {
  ai: {
    provider: 'siliconflow' | 'openai';
    apiKey: string;
    baseUrl: string;
  };
  models: {
    chat: string;
    vision: string;
    translation: string;
    reasoning: string;
  };
  system: {
    language: 'zh' | 'en';
    theme: 'dark' | 'light' | 'system';
  };
}

interface SettingsState {
  config: AppConfig | null;
  isLoading: boolean;
  initialize: () => Promise<void>;
  updateConfig: (section: keyof AppConfig, value: Partial<AppConfig[keyof AppConfig]>) => void;
  setTheme: (theme: AppConfig['system']['theme']) => void;
}

export const useSettings = create<SettingsState>((set, get) => ({
  config: null,
  isLoading: true,

  initialize: async () => {
    try {
      if (window.ipcRenderer) {
        const config = await window.ipcRenderer.invoke('settings:get');
        set({ config, isLoading: false });
        
        // Apply theme immediately
        if (config.system?.theme) {
             // Implementation for theme application if needed, e.g. document.documentElement.classList
        }
      } else {
        // Fallback for non-Electron environments (e.g. Browser Dev)
        console.warn('IPC not available, using default config');
        set({ 
            config: {
                ai: { apiKey: '', baseUrl: 'https://api.siliconflow.cn/v1', provider: 'siliconflow' },
                models: { chat: 'Pro/deepseek-ai/DeepSeek-V3', vision: 'Qwen/Qwen3-VL-32B-Instruct', translation: 'Qwen/Qwen2.5-7B-Instruct', reasoning: 'deepseek-ai/DeepSeek-R1' },
                system: { language: 'zh', theme: 'dark' }
            }, 
            isLoading: false 
        });
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
      set({ isLoading: false });
    }
  },

  updateConfig: (section, value) => {
    const currentConfig = get().config;
    if (!currentConfig) return;

    const newSection = { ...currentConfig[section], ...value };
    const newConfig = { ...currentConfig, [section]: newSection };

    set({ config: newConfig });

    if (window.ipcRenderer) {
      // We save the WHOLE config or just the section? 
      // Main process 'settings:set' expects (key, value). 
      // If we want to update nested, we might need to handle it in main or send the whole config object to a specific key if the store was structure differently.
      // But electron-store set('key', value) works for top level keys.
      // So we update the top level section.
      window.ipcRenderer.send('settings:set', section, newSection);
    }
  },
  
  setTheme: (theme) => {
      const { updateConfig } = get();
      updateConfig('system', { theme });
      // Apply class logic here or in a useEffect in MainLayout
  }
}));
