import { ipcMain } from 'electron';

interface AppConfig {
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

const defaults: AppConfig = {
  ai: {
    provider: 'siliconflow',
    apiKey: '',
    baseUrl: 'https://api.siliconflow.cn/v1'
  },
  models: {
    chat: 'Pro/deepseek-ai/DeepSeek-V3',
    vision: 'Qwen/Qwen3-VL-32B-Instruct',
    translation: 'Qwen/Qwen2.5-7B-Instruct',
    reasoning: 'deepseek-ai/DeepSeek-R1'
  },
  system: {
    language: 'zh',
    theme: 'dark'
  }
};

let store: any;

export async function setupStore() {
  const { default: Store } = await import('electron-store');
  store = new Store<AppConfig>({
    defaults
  });

  // Generic Get/Set (Legacy support if needed)
  ipcMain.handle('store:get', (_event, key) => {
    return store.get(key);
  });

  ipcMain.handle('store:set', (_event, key, value) => {
    store.set(key, value);
  });
  
  ipcMain.handle('store:delete', (_event, key) => {
      store.delete(key as any);
  });

  // Settings Specific IPC
  ipcMain.handle('settings:get', (_event, key: keyof AppConfig | undefined) => {
    if (key) {
      return store.get(key);
    }
    return store.store;
  });

  ipcMain.on('settings:set', (_event, key: string, value: any) => {
    store.set(key, value);
    // Optionally broadcast change if we had multiple windows
  });
}

export function getStore() {
  return store;
}
