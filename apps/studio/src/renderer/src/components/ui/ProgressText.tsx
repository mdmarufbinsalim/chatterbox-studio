import type { ReactNode } from 'react'

export function ProgressText({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="mt-2 flex justify-between text-small text-muted tabular-nums">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  )
}
