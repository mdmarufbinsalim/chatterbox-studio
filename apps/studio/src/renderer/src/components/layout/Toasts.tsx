import { useStudio } from '../../store'
import { cx } from '../ui'

export function Toasts() {
  const { toasts } = useStudio()
  return (
    <div className="fixed right-5 bottom-21 z-60 flex max-w-105 flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'rounded-[10px] px-3.5 py-2.75 text-ui shadow-pop',
            t.tone === 'error' ? 'bg-danger text-white' : 'bg-accent text-accent-fg'
          )}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
