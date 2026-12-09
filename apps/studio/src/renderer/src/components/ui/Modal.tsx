import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { iconBtn } from './classes'

export function Modal({
  title,
  titleId,
  onClose,
  closeDisabled,
  children
}: {
  title: string
  titleId: string
  onClose: () => void
  closeDisabled?: boolean
  children: ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40"
      onMouseDown={(e) => e.target === e.currentTarget && !closeDisabled && onClose()}
    >
      <div
        className="flex max-h-[calc(100vh-40px)] w-[min(520px,calc(100vw-40px))] flex-col gap-1 overflow-auto rounded-2xl bg-surface px-6 py-5.5 shadow-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id={titleId}>{title}</h2>
          <button className={iconBtn()} onClick={onClose} disabled={closeDisabled} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
