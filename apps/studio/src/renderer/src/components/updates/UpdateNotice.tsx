import { ArrowUpCircle, Loader2, RefreshCw } from 'lucide-react'
import { useStudio } from '../../store'
import { cx, linkBtn } from '../ui'

const pill = 'flex w-full items-center gap-2 rounded-[9px] border px-2.5 py-2 text-left text-small text-fg hover:brightness-97 [&>svg]:flex-none'

/** Compact update status for the sidebar footer: version, "Update available", progress. */
export function UpdateNotice() {
  const { update, setUpdateOpen } = useStudio()
  if (!update) return null

  if (update.phase === 'available' || update.phase === 'ready') {
    return (
      <button className={cx(pill, 'border-brand bg-brand-soft [&>svg]:text-brand')} onClick={() => setUpdateOpen(true)}>
        <ArrowUpCircle size={15} />
        <span>
          Update available <strong>v{update.version}</strong>
        </span>
      </button>
    )
  }
  if (update.phase === 'downloading' || update.phase === 'installing') {
    return (
      <button className={cx(pill, 'border-line-strong bg-surface-2')} onClick={() => setUpdateOpen(true)}>
        <Loader2 size={15} className="animate-spin" />
        <span>
          {update.phase === 'installing' ? 'Installing update…' : `Downloading update ${Math.round(update.percent)}%`}
        </span>
      </button>
    )
  }

  const checking = update.phase === 'checking'
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-muted">
      <span>v{update.current}</span>
      {update.phase !== 'unsupported' && (
        <button className={linkBtn} onClick={() => setUpdateOpen(true)} disabled={checking}>
          {checking ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          {checking ? 'Checking…' : 'Check for updates'}
        </button>
      )}
    </div>
  )
}
