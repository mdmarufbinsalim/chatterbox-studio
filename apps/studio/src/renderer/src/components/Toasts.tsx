import { useStudio } from '../store'

export function Toasts() {
  const { toasts } = useStudio()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone === 'error' ? 'toast-error' : ''}`}>
          {t.message}
        </div>
      ))}
    </div>
  )
}
