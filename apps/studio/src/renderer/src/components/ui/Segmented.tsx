import type { ReactNode } from 'react'

export function Segmented({ children }: { children: ReactNode }) {
  return <div className="flex gap-0.75 rounded-[10px] bg-surface-2 p-0.75">{children}</div>
}
