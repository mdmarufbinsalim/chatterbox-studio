import type { ReactNode } from 'react'
import { cx } from './classes'

export function Segment({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      className={cx(
        'inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg font-[550]',
        active ? 'bg-surface text-fg shadow-raised' : 'text-muted hover:text-fg'
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
