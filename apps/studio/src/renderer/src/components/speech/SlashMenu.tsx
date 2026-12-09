import { Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cx } from '../ui'

export interface SlashItem {
  key: string
  label: string
  /** Shown on the right, e.g. the literal tag "[laugh]". */
  detail?: string
}

interface Props {
  items: SlashItem[]
  active: number
  title: string
  empty: string
  top: number
  left: number
  onHover: (index: number) => void
  onPick: (index: number) => void
}

/** Floating command list opened by "/" in the script editor. Keyboard handling lives in the editor. */
export function SlashMenu({ items, active, title, empty, top, left, onHover, onPick }: Props) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <div
      className="absolute z-30 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-pop"
      style={{ top, left }}
      role="listbox"
      aria-label={title}
      // Keep focus (and the caret) in the textarea while clicking items.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="border-b border-line px-3 py-2 text-xs font-semibold tracking-[0.04em] text-muted uppercase">
        {title}
      </div>
      <div ref={list} className="max-h-64 overflow-auto p-1">
        {items.length === 0 && <div className="px-2.5 py-2 text-small text-muted">{empty}</div>}
        {items.map((item, i) => (
          <button
            key={item.key}
            data-index={i}
            role="option"
            aria-selected={i === active}
            className={cx(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left',
              i === active ? 'bg-surface-2 text-fg' : 'text-fg/90'
            )}
            onMouseMove={() => i !== active && onHover(i)}
            onClick={() => onPick(i)}
          >
            <span className="grid size-6 flex-none place-items-center rounded-md border border-line bg-surface-2 text-brand">
              <Sparkles size={13} />
            </span>
            <span className="flex-1 truncate">{item.label}</span>
            {item.detail && <span className="font-mono text-fine text-muted">{item.detail}</span>}
          </button>
        ))}
      </div>
      <div className="border-t border-line px-3 py-1.5 text-fine text-muted">↑↓ to choose · Enter to insert · Esc to close</div>
    </div>
  )
}
