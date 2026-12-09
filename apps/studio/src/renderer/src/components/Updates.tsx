import { AlertTriangle, ArrowUpCircle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react'
import type { UpdateState } from '../../../shared/types'
import { formatGB } from '../lib/format'
import { useStudio } from '../store'

/** Compact update status for the sidebar footer: version, "Update available", progress. */
export function UpdateNotice() {
  const { update, setUpdateOpen } = useStudio()
  if (!update) return null

  if (update.phase === 'available' || update.phase === 'ready') {
    return (
      <button className="update-pill" onClick={() => setUpdateOpen(true)}>
        <ArrowUpCircle size={15} />
        <span>
          Update available <strong>v{update.version}</strong>
        </span>
      </button>
    )
  }
  if (update.phase === 'downloading' || update.phase === 'installing') {
    return (
      <button className="update-pill busy" onClick={() => setUpdateOpen(true)}>
        <Loader2 size={15} className="spin" />
        <span>
          {update.phase === 'installing' ? 'Installing update…' : `Downloading update ${Math.round(update.percent)}%`}
        </span>
      </button>
    )
  }

  const checking = update.phase === 'checking'
  return (
    <div className="version-row">
      <span>v{update.current}</span>
      {update.phase !== 'unsupported' && (
        <button className="link-btn" onClick={() => setUpdateOpen(true)} disabled={checking}>
          {checking ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
          {checking ? 'Checking…' : 'Check for updates'}
        </button>
      )}
    </div>
  )
}

/** The "Available updates" dialog with "Update now". */
export function UpdateDialog() {
  const { update, updateOpen, setUpdateOpen, jobs, toast } = useStudio()
  if (!updateOpen || !update) return null

  const close = () => setUpdateOpen(false)
  const busyJobs = jobs.length

  const updateNow = async () => {
    if (busyJobs && !window.confirm(`${busyJobs} generation(s) still running will stop when the app restarts. Update anyway?`)) {
      return
    }
    try {
      await window.studio.updateNow()
    } catch (e) {
      toast(String(e), 'error')
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="update-title">
        <div className="modal-head">
          <h2 id="update-title">Updates</h2>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <UpdateBody state={update} onCheck={() => window.studio.checkForUpdates()} />
        <div className="modal-foot">
          {(update.phase === 'available' || update.phase === 'ready') && (
            <>
              <button className="btn btn-ghost" onClick={close}>
                Later
              </button>
              <button className="btn btn-primary" onClick={updateNow}>
                <ArrowUpCircle size={16} /> {update.phase === 'ready' ? 'Restart and update' : 'Update now'}
              </button>
            </>
          )}
          {update.phase === 'error' && (
            <>
              <button className="btn btn-ghost" onClick={() => window.studio.openReleasesPage()}>
                Open download page
              </button>
              <button className="btn btn-primary" onClick={() => window.studio.checkForUpdates()}>
                <RefreshCw size={16} /> Try again
              </button>
            </>
          )}
          {(update.phase === 'up-to-date' || update.phase === 'idle' || update.phase === 'unsupported') && (
            <button className="btn btn-primary" onClick={close}>
              Done
            </button>
          )}
          {update.phase === 'downloading' && (
            <button className="btn btn-ghost" onClick={close}>
              Hide
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function UpdateBody({ state, onCheck }: { state: UpdateState; onCheck: () => void }) {
  switch (state.phase) {
    case 'unsupported':
      return <p className="muted">{state.reason} You are running v{state.current}.</p>
    case 'idle':
    case 'checking':
      return (
        <div className="update-status">
          <Loader2 size={18} className="spin" />
          <span>Checking GitHub for a newer version… (you have v{state.current})</span>
        </div>
      )
    case 'up-to-date':
      return (
        <div className="update-status">
          <CheckCircle2 size={18} className="ok" />
          <span>
            You're up to date with <strong>v{state.current}</strong>.{' '}
            <button className="link-btn" onClick={onCheck}>
              Check again
            </button>
          </span>
        </div>
      )
    case 'available':
      return (
        <>
          <div className="update-status">
            <ArrowUpCircle size={18} className="brand" />
            <span>
              <strong>v{state.version}</strong> is available. You have v{state.current}.
              {state.size ? ` Download size about ${formatGB(state.size)}.` : ''}
            </span>
          </div>
          {state.notes && <pre className="release-notes">{state.notes}</pre>}
          <p className="hint">
            The app restarts to finish updating. Your voices, history and downloaded models are kept.
          </p>
        </>
      )
    case 'downloading': {
      const pct = Math.round(state.percent)
      return (
        <div className="progress-block">
          <div className="update-status">
            <Loader2 size={18} className="spin" />
            <span>Downloading v{state.version}…</span>
          </div>
          <div className="progress">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="progress-text">
            <span>
              {state.total ? `${formatGB(state.transferred)} of ${formatGB(state.total)}` : 'Starting…'}
              {state.bytesPerSecond > 0 && ` · ${(state.bytesPerSecond / 1e6).toFixed(1)} MB/s`}
            </span>
            <span>{pct}%</span>
          </div>
          <p className="hint">The app restarts by itself when the download finishes.</p>
        </div>
      )
    }
    case 'ready':
      return (
        <div className="update-status">
          <CheckCircle2 size={18} className="ok" />
          <span>v{state.version} is downloaded and ready to install.</span>
        </div>
      )
    case 'installing':
      return (
        <div className="update-status">
          <Loader2 size={18} className="spin" />
          <span>Installing v{state.version}. The app will restart in a moment…</span>
        </div>
      )
    case 'error':
      return (
        <div className="update-status">
          <AlertTriangle size={18} className="danger" />
          <span>Update failed: {state.message}</span>
        </div>
      )
  }
}
