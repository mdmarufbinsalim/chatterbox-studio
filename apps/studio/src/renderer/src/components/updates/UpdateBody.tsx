import { AlertTriangle, ArrowUpCircle, CheckCircle2, Loader2 } from 'lucide-react'
import type { UpdateState } from '../../../../shared/types'
import { formatGB } from '../../lib/format'
import { hint, linkBtn, Progress, ProgressText } from '../ui'

const status = 'mb-2.5 flex items-start gap-2.5 leading-normal [&>svg]:mt-0.5 [&>svg]:flex-none'

/** What the update dialog says for each update phase. */
export function UpdateBody({ state, onCheck }: { state: UpdateState; onCheck: () => void }) {
  switch (state.phase) {
    case 'unsupported':
      return <p className="text-muted">{state.reason} You are running v{state.current}.</p>
    case 'idle':
    case 'checking':
      return (
        <div className={status}>
          <Loader2 size={18} className="animate-spin" />
          <span>Checking GitHub for a newer version… (you have v{state.current})</span>
        </div>
      )
    case 'up-to-date':
      return (
        <div className={status}>
          <CheckCircle2 size={18} className="text-ok" />
          <span>
            You're up to date with <strong>v{state.current}</strong>.{' '}
            <button className={linkBtn} onClick={onCheck}>
              Check again
            </button>
          </span>
        </div>
      )
    case 'available':
      return (
        <>
          <div className={status}>
            <ArrowUpCircle size={18} className="text-brand" />
            <span>
              <strong>v{state.version}</strong> is available. You have v{state.current}.
              {state.size ? ` Download size about ${formatGB(state.size)}.` : ''}
            </span>
          </div>
          {state.notes && <pre className="mb-1.5 max-h-55 overflow-auto rounded-[10px] bg-surface-2 px-3.5 py-3 font-sans text-ui leading-normal whitespace-pre-wrap">{state.notes}</pre>}
          <p className={hint}>
            The app restarts to finish updating. Your voices, history and downloaded models are kept.
          </p>
        </>
      )
    case 'downloading': {
      const pct = Math.round(state.percent)
      return (
        <div className="w-full">
          <div className={status}>
            <Loader2 size={18} className="animate-spin" />
            <span>Downloading v{state.version}…</span>
          </div>
          <Progress percent={pct} />
          <ProgressText
            left={
              <>
                {state.total ? `${formatGB(state.transferred)} of ${formatGB(state.total)}` : 'Starting…'}
                {state.bytesPerSecond > 0 && ` · ${(state.bytesPerSecond / 1e6).toFixed(1)} MB/s`}
              </>
            }
            right={`${pct}%`}
          />
          <p className={hint}>The app restarts by itself when the download finishes.</p>
        </div>
      )
    }
    case 'ready':
      return (
        <div className={status}>
          <CheckCircle2 size={18} className="text-ok" />
          <span>v{state.version} is downloaded and ready to install.</span>
        </div>
      )
    case 'installing':
      return (
        <div className={status}>
          <Loader2 size={18} className="animate-spin" />
          <span>Installing v{state.version}. The app will restart in a moment…</span>
        </div>
      )
    case 'error':
      return (
        <div className={status}>
          <AlertTriangle size={18} className="text-danger" />
          <span>Update failed: {state.message}</span>
        </div>
      )
  }
}
