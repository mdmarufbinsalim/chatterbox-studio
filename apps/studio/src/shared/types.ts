// Types shared by the Electron main process, the preload bridge and the React UI.
// They mirror what the Python engine (packages/engine/src/cbx/worker.py) sends.

export type ModelId = 'turbo' | 'standard'

export interface EngineStatus {
  device: string
  loaded_model: ModelId | null
  loading_model: ModelId | null
  data_dir: string
  tags: string[]
}

export interface ModelInfo {
  id: ModelId
  installed: boolean
  status: 'installed' | 'missing' | 'downloading' | 'error'
  bytes_done: number
  bytes_total: number
  error: string | null
}

export interface Voice {
  id: string
  name: string
  description: string
  created: number
  duration: number
  path: string
  /** Shipped with the app; can't be renamed or deleted. The fields below are set only for these. */
  builtin?: boolean
  gender?: 'male' | 'female'
  accent?: string
  license?: string
  source?: string
}

export interface GenerateParams {
  text: string
  voice_id: string | null
  model: ModelId
  temperature: number
  top_p: number
  exaggeration: number
  cfg: number
  seed: number
}

export interface Job {
  id: string
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled'
  created: number
  done: number
  total: number
  error: string | null
  history_id: string | null
  ahead: number
  text: string
  model: ModelId
  voice_id: string | null
  warning?: string | null
}

export interface HistoryItem {
  id: string
  created: number
  text: string
  voice_id: string | null
  voice_name: string
  model: ModelId
  settings: Omit<GenerateParams, 'text' | 'voice_id' | 'model'>
  audio_seconds: number
  generate_seconds: number
  path: string
}

/** Lifecycle of the engine process, as seen by the main process. */
export type EngineState =
  | { phase: 'starting' }
  | { phase: 'ready'; status: EngineStatus }
  | { phase: 'crashed'; message: string; log: string }

/** In-app update lifecycle (see src/main/updater.ts). `current` is the running version. */
export type UpdateState = { current: string } & (
  | { phase: 'unsupported'; reason: string }
  | { phase: 'idle' }
  | { phase: 'checking' }
  | { phase: 'up-to-date'; checkedAt: number }
  | { phase: 'available'; version: string; notes: string; releaseDate: string; size: number | null }
  | { phase: 'downloading'; version: string; percent: number; transferred: number; total: number; bytesPerSecond: number }
  | { phase: 'ready'; version: string }
  | { phase: 'installing'; version: string }
  // version is set when a downloaded update failed to install, so "Try again" can retry the install.
  | { phase: 'error'; message: string; version?: string }
)

export type EngineEvent =
  | { event: 'ready'; data: EngineStatus }
  | { event: 'status'; data: EngineStatus }
  | { event: 'job'; data: Job }
  | { event: 'download'; data: ModelInfo }
  | { event: 'state'; data: EngineState }
  | { event: 'update'; data: UpdateState }

export interface AddVoiceInput {
  wav: ArrayBuffer
  name: string
  description: string
  consent: boolean
}

export type ThemeMode = 'system' | 'light' | 'dark'

export interface StudioApi {
  call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>
  onEvent(listener: (e: EngineEvent) => void): () => void
  engineState(): Promise<EngineState>
  restartEngine(): Promise<void>
  addVoice(input: AddVoiceInput): Promise<Voice>
  readAudio(kind: 'voices' | 'history', id: string): Promise<Uint8Array>
  saveAudio(historyId: string, suggestedName: string): Promise<string | null>
  openDataFolder(): Promise<void>
  updateState(): Promise<UpdateState>
  checkForUpdates(): Promise<UpdateState>
  updateNow(): Promise<void>
  openReleasesPage(): Promise<void>
  getTheme(): Promise<ThemeMode>
  setTheme(mode: ThemeMode): Promise<ThemeMode>
  platform: string
}
