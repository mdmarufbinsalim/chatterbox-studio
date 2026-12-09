import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { EngineState, EngineStatus, HistoryItem, Job, ModelInfo, UpdateState, Voice } from '../../shared/types'

export type Page = 'speech' | 'voices' | 'history'

export interface NowPlaying {
  kind: 'voices' | 'history'
  id: string
  title: string
  subtitle: string
}

interface Studio {
  engine: EngineState
  status: EngineStatus | null
  models: ModelInfo[]
  voices: Voice[]
  history: HistoryItem[]
  jobs: Job[]
  page: Page
  setPage: (p: Page) => void
  nowPlaying: NowPlaying | null
  play: (item: NowPlaying | null) => void
  refreshVoices: () => Promise<void>
  refreshHistory: () => Promise<void>
  refreshModels: () => Promise<void>
  trackJob: (job: Job) => void
  toast: (message: string, tone?: 'info' | 'error') => void
  toasts: { id: number; message: string; tone: 'info' | 'error' }[]
  update: UpdateState | null
  updateOpen: boolean
  setUpdateOpen: (open: boolean) => void
}

const Ctx = createContext<Studio | null>(null)

export function useStudio(): Studio {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStudio outside provider')
  return v
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [engine, setEngine] = useState<EngineState>({ phase: 'starting' })
  const [status, setStatus] = useState<EngineStatus | null>(null)
  const [models, setModels] = useState<ModelInfo[]>([])
  const [voices, setVoices] = useState<Voice[]>([])
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [page, setPage] = useState<Page>('speech')
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null)
  const [toasts, setToasts] = useState<Studio['toasts']>([])
  const [update, setUpdate] = useState<UpdateState | null>(null)
  const [updateOpen, setUpdateOpen] = useState(false)
  const toastId = useRef(0)

  const toast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 7000 : 4000)
  }, [])

  const refreshVoices = useCallback(async () => setVoices(await window.studio.call<Voice[]>('voices.list')), [])
  const refreshHistory = useCallback(
    async () => setHistory(await window.studio.call<HistoryItem[]>('history.list')),
    []
  )
  const refreshModels = useCallback(async () => setModels(await window.studio.call<ModelInfo[]>('models.list')), [])

  const trackJob = useCallback((job: Job) => {
    setJobs((list) => {
      const rest = list.filter((j) => j.id !== job.id)
      return job.status === 'queued' || job.status === 'running' ? [...rest, job] : rest
    })
  }, [])

  const loadAll = useCallback(async () => {
    await Promise.all([
      refreshModels(),
      refreshVoices(),
      refreshHistory(),
      window.studio.call<Job[]>('jobs.list').then(setJobs)
    ])
  }, [refreshModels, refreshVoices, refreshHistory])

  useEffect(() => {
    const apply = (s: EngineState) => {
      setEngine(s)
      if (s.phase === 'ready') {
        setStatus(s.status)
        loadAll().catch(() => undefined)
      }
    }
    window.studio.engineState().then(apply)
    window.studio.updateState().then(setUpdate)
    return window.studio.onEvent((e) => {
      switch (e.event) {
        case 'update':
          setUpdate(e.data)
          break
        case 'state':
          apply(e.data)
          break
        case 'status':
          setStatus(e.data)
          break
        case 'download':
          setModels((ms) => ms.map((m) => (m.id === e.data.id ? e.data : m)))
          break
        case 'job':
          trackJob(e.data)
          if (e.data.status === 'done' && e.data.history_id) {
            const job = e.data
            refreshHistory().catch(() => undefined)
            setNowPlaying({ kind: 'history', id: job.history_id!, title: job.text, subtitle: 'Just generated' })
          } else if (e.data.status === 'error') {
            toast(`Generation failed: ${e.data.error}`, 'error')
          }
          break
      }
    })
  }, [loadAll, refreshHistory, trackJob, toast])

  const value = useMemo<Studio>(
    () => ({
      engine, status, models, voices, history, jobs, page, setPage, nowPlaying, play: setNowPlaying,
      refreshVoices, refreshHistory, refreshModels, trackJob, toast, toasts, update, updateOpen, setUpdateOpen
    }),
    [engine, status, models, voices, history, jobs, page, nowPlaying, refreshVoices, refreshHistory,
      refreshModels, trackJob, toast, toasts, update, updateOpen]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
