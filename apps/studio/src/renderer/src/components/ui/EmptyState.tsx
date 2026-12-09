import type { ReactNode } from 'react'

export function EmptyState({
  icon,
  title,
  text,
  children
}: {
  icon: ReactNode
  title: string
  text: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong px-5 py-15 text-center text-muted">
      {icon}
      <h3 className="text-fg">{title}</h3>
      <p className="mb-2">{text}</p>
      {children}
    </div>
  )
}
