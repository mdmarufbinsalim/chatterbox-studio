import { Download, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { errorMessage, formatGB } from '../../lib/format'
import { useStudio } from '../../store'
import { btn, gateLayout, hint, Progress, ProgressText } from '../ui'

/** First-run screen: download the Turbo model. */
export function ModelSetup() {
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
    <div className={gateLayout}>
      <div className="flex max-w-130 flex-col items-center gap-3 rounded-2xl border border-line bg-surface px-10 py-9 shadow-card dark:shadow-none">
        <div className="grid size-12 place-items-center rounded-[14px] bg-brand-soft text-brand">
          <Download size={22} />
        </div>
        <h2>One-time setup: download the voice model</h2>
        <p className="text-muted">
          Chatterbox Turbo is about {formatGB(turbo.bytes_total)}. It downloads once, then everything runs on this
          computer with no internet connection.
        </p>

        {downloading ? (
          <div className="w-full">
            <Progress percent={pct} />
            <ProgressText
              left={
                <>
                  {formatGB(turbo.bytes_done)} of {formatGB(turbo.bytes_total)}
                </>
              }
              right={`${pct}%`}
            />
            <p className={hint}>You can leave this window open. Interrupted downloads resume where they stopped.</p>
          </div>
        ) : (
          <>
            {turbo.status === 'error' && <p className="my-1 text-ui text-danger">Download failed: {turbo.error}</p>}
            <button className={btn('primary', 'lg')} onClick={start} disabled={starting}>
              {starting ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
              {turbo.status === 'error' ? 'Try again' : 'Download model'}
            </button>
          </>
        )}
        <p className="text-fine text-muted">
          Model by Resemble AI, MIT license. Every clip it makes carries an inaudible watermark.
        </p>
      </div>
    </div>
  )
}
