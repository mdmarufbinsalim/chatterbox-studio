import type { ReactNode } from 'react'

export function ModalFoot({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex justify-end gap-2">{children}</div>
}
