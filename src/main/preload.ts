import { contextBridge, ipcRenderer, webUtils } from 'electron'

contextBridge.exposeInMainWorld('electron', {
  on(channel: string, listener: (event: any, ...args: any[]) => void) {
    ipcRenderer.on(channel, listener)
  },
  off(channel: string, listener: (event: any, ...args: any[]) => void) {
    ipcRenderer.off(channel, listener)
  },
  send(channel: string, ...args: any[]) {
    ipcRenderer.send(channel, ...args)
  },
  invoke(channel: string, ...args: any[]) {
    return ipcRenderer.invoke(channel, ...args)
  }
})

contextBridge.exposeInMainWorld('ipcRenderer', {
  on(channel: string, listener: (event: any, ...args: any[]) => void) {
    ipcRenderer.on(channel, listener)
  },
  off(channel: string, listener: (event: any, ...args: any[]) => void) {
    ipcRenderer.off(channel, listener)
  },
  send(channel: string, ...args: any[]) {
    ipcRenderer.send(channel, ...args)
  },
  invoke(channel: string, ...args: any[]) {
    return ipcRenderer.invoke(channel, ...args)
  },
  store: {
    get: (key: string) => ipcRenderer.invoke('store:get', key),
    set: (key: string, value: any) => ipcRenderer.invoke('store:set', key, value),
    delete: (key: string) => ipcRenderer.invoke('store:delete', key),
  },
  resizeWindow: (height: number) => ipcRenderer.send('resize-window', height),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  arena: {
    startBattle: (models: any[], prompt: string, systemPrompt: string) => ipcRenderer.send('arena:start-battle', models, prompt, systemPrompt),
    stopBattle: () => ipcRenderer.send('arena:stop-battle'),
    onUpdate: (callback: (event: any, data: any) => void) => ipcRenderer.on('arena:update', callback),
    removeUpdateListener: (callback: (event: any, data: any) => void) => ipcRenderer.removeListener('arena:update', callback),
    removeAllUpdateListeners: () => ipcRenderer.removeAllListeners('arena:update'),
  }
})
