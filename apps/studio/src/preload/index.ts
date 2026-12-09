import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { EngineEvent, StudioApi } from '../shared/types'

const api: StudioApi = {
  call: (method, params) => ipcRenderer.invoke('engine:call', method, params),
  onEvent: (listener) => {
    const handler = (_e: IpcRendererEvent, event: EngineEvent) => listener(event)
    ipcRenderer.on('engine:event', handler)
    return () => ipcRenderer.removeListener('engine:event', handler)
  },
  engineState: () => ipcRenderer.invoke('engine:state'),
  restartEngine: () => ipcRenderer.invoke('engine:restart'),
  addVoice: (input) => ipcRenderer.invoke('voices:add', input),
  readAudio: (kind, id) => ipcRenderer.invoke('audio:read', kind, id),
  saveAudio: (historyId, name) => ipcRenderer.invoke('audio:save', historyId, name),
  openDataFolder: () => ipcRenderer.invoke('app:openData'),
  platform: process.platform
}

contextBridge.exposeInMainWorld('studio', api)
