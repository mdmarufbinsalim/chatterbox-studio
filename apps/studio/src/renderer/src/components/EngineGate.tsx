import { AlertTriangle, Download, Loader2, RotateCcw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { errorMessage, formatGB } from '../lib/format'
import { useStudio } from '../store'

/** Shows startup, crash and first-run model download screens until the app can generate speech. */
export function EngineGate({ children }: { children: ReactNode }) {
  const { engine, models } = useStudio()

  if (engine.phase === 'starting') {
    return (
      <div className="gate">
        <Loader2 className="spin" size={28} />
        <h2>Starting the voice engine…</h2>
        <p className="muted">This takes a few seconds.</p>
      </div>
    )
  }

  if (engine.phase === 'crashed') {
    return (
      <div className="gate">
        <AlertTriangle size={30} className="danger" />
        <h2>The voice engine stopped</h2>
        <p className="muted">{engine.message}</p>
        {engine.log && <pre className="log">{engine.log}</pre>}
        <button className="btn btn-primary" onClick={() => window.studio.restartEngine()}>
          <RotateCcw size={16} /> Restart engine
        </button>
      </div>
    )
  }

  const turbo = models.find((m) => m.id === 'turbo')
  if (!models.length) {
    return (
      <div className="gate">
        <Loader2 className="spin" size={28} />
      </div>
    )
  }
  if (turbo && !turbo.installed) return <ModelSetup />
  return <>{children}</>
}

function ModelSetup() {
  const { models, refreshModels, toast } = useStudio()
  const turbo = models.find((m) => m.id === 'turbo')!
  const [starting, setStarting] = useState(false)
  const downloading = turbo.status === 'downloading'
  const pct = turbo.bytes_total ? Math.round((turbo.bytes_done / turbo.bytes_total) * 100) : 0

  async function start() {
    setStarting(true)
    try {
      await window.studio.call('models.download', { model: 'turbo' })
      await refreshModels()
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="gate">
      <div className="setup-card">
        <div className="setup-icon">
          <Download size={22} />
        </div>
        <h2>One-time setup: download the voice model</h2>
        <p className="muted">
          Chatterbox Turbo is about {formatGB(turbo.bytes_total)}. It downloads once, then everything runs on this
          computer with no internet connection.
        </p>

        {downloading ? (
          <div className="progress-block">
            <div className="progress">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="progress-text">
              <span>
                {formatGB(turbo.bytes_done)} of {formatGB(turbo.bytes_total)}
              </span>
              <span>{pct}%</span>
            </div>
            <p className="hint">You can leave this window open. Interrupted downloads resume where they stopped.</p>
          </div>
        ) : (
          <>
            {turbo.status === 'error' && <p className="error-text">Download failed: {turbo.error}</p>}
            <button className="btn btn-primary btn-lg" onClick={start} disabled={starting}>
              {starting ? <Loader2 className="spin" size={16} /> : <Download size={16} />}
              {turbo.status === 'error' ? 'Try again' : 'Download model'}
            </button>
          </>
        )}
        <p className="fine">
          Model by Resemble AI, MIT license. Every clip it makes carries an inaudible watermark.
        </p>
      </div>
    </div>
  )
}
