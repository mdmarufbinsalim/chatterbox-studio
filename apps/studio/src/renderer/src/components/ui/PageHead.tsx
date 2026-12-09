import type { ReactNode } from 'react'

/** Page title and subtitle, with optional actions on the right. */
export function PageHead({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div>
        <h1>{title}</h1>
        <p className="mt-1.5 text-muted">{subtitle}</p>
      </div>
      {children}
    </header>
  )
}
