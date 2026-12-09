import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { useStudio } from '../../store'
import { btn, gateLayout } from '../ui'
import { ModelSetup } from './ModelSetup'

/** Shows startup, crash and first-run model download screens until the app can generate speech. */
export function EngineGate({ children }: { children: ReactNode }) {
  const { engine, models } = useStudio()

  if (engine.phase === 'starting') {
    return (
      <div className={gateLayout}>
        <Loader2 className="animate-spin" size={28} />
        <h2>Starting the voice engine…</h2>
        <p className="text-muted">This takes a few seconds.</p>
      </div>
    )
  }

  if (engine.phase === 'crashed') {
    return (
      <div className={gateLayout}>
        <AlertTriangle size={30} className="text-danger" />
        <h2>The voice engine stopped</h2>
        <p className="text-muted">{engine.message}</p>
        {engine.log && <pre className="max-h-55 max-w-180 overflow-auto rounded-lg bg-surface-2 p-3 text-left text-fine whitespace-pre-wrap">{engine.log}</pre>}
        <button className={btn()} onClick={() => window.studio.restartEngine()}>
          <RotateCcw size={16} /> Restart engine
        </button>
      </div>
    )
  }

  const turbo = models.find((m) => m.id === 'turbo')
  if (!models.length) {
    return (
      <div className={gateLayout}>
        <Loader2 className="animate-spin" size={28} />
      </div>
    )
  }
  if (turbo && !turbo.installed) return <ModelSetup />
  return <>{children}</>
}
