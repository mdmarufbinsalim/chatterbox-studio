import { Loader2, X } from 'lucide-react'
import type { Job, Voice } from '../../../../shared/types'
import { errorMessage } from '../../lib/format'
import { useStudio } from '../../store'
import { cx, iconBtn, panelTitle, Progress, truncate } from '../ui'

export function JobQueue({ jobs, voices }: { jobs: Job[]; voices: Voice[] }) {
  const { toast } = useStudio()
  if (!jobs.length) return null
  const sorted = [...jobs].sort((a, b) => a.created - b.created)
  return (
    <div className="rounded-xl border border-line bg-surface px-4 pt-3.5 pb-1.5">
      <div className={panelTitle}>In progress</div>
      {sorted.map((job) => {
        const voice = voices.find((v) => v.id === job.voice_id)?.name ?? 'Default voice'
        const pct = job.total ? (job.done / job.total) * 100 : 0
        return (
          <div key={job.id} className="flex items-center gap-3 border-t border-line py-2.5">
            <div className="min-w-0 flex-1">
              <div className={cx(truncate, 'mb-0.5')}>{job.text}</div>
              <div className="text-small text-muted">
                {voice} · {job.model === 'turbo' ? 'Turbo' : 'Standard'} ·{' '}
                {job.status === 'queued'
                  ? job.ahead
                    ? `waiting (${job.ahead} ahead)`
                    : 'waiting'
                  : `part ${Math.min(job.done + 1, job.total)} of ${job.total}`}
              </div>
              {job.status === 'running' && (
                <Progress slim percent={Math.max(pct, 6)} indeterminate={job.done === 0} />
              )}
            </div>
            {job.status === 'running' ? (
              <Loader2 className="animate-spin text-muted" size={16} />
            ) : (
              <button
                className={iconBtn()}
                title="Cancel"
                onClick={() => window.studio.call('jobs.cancel', { id: job.id }).catch((e) => toast(errorMessage(e), 'error'))}
              >
                <X size={16} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
