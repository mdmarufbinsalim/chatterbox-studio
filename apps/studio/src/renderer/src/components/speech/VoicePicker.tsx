import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Voice } from '../../../../shared/types'
import { useStudio } from '../../store'
import { Avatar, cx, truncate } from '../ui'

const voiceRow = 'flex w-full items-center gap-2.5 rounded-[10px] bg-surface px-2.5 py-2 text-left'

export function VoicePicker({
  voices,
  value,
  onChange
}: {
  voices: Voice[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  const { setPage } = useStudio()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const selected = voices.find((v) => v.id === value)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])

  const options = useMemo(
    () => [{ id: null as string | null, name: 'Default voice', description: 'Built into the model' }, ...voices],
    [voices]
  )

  return (
    <div className="relative" ref={box}>
      <button className={cx(voiceRow, 'border border-line-strong hover:bg-surface-2')} onClick={() => setOpen((o) => !o)}>
        <Avatar name={selected?.name ?? 'Default'} />
        <div className="min-w-0 flex-1">
          <div className={cx(truncate, 'font-[550]')}>{selected?.name ?? 'Default voice'}</div>
          <div className="text-small text-muted">{selected ? `${selected.duration.toFixed(0)} s reference` : 'Built into the model'}</div>
        </div>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="absolute top-[calc(100%+6px)] right-0 left-0 z-20 max-h-85 overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          {options.map((v) => (
            <button
              key={v.id ?? 'default'}
              className={cx(voiceRow, 'hover:bg-surface-2', v.id === value && 'bg-surface-2')}
              onClick={() => {
                onChange(v.id)
                setOpen(false)
              }}
            >
              <Avatar name={v.name} />
              <div className="min-w-0 flex-1">
                <div className={cx(truncate, 'font-[550]')}>{v.name}</div>
                {v.description && <div className="text-small text-muted">{v.description}</div>}
              </div>
            </button>
          ))}
          <button
            className={cx(voiceRow, 'justify-center font-[550] text-brand hover:bg-surface-2')}
            onClick={() => {
              setOpen(false)
              setPage('voices')
            }}
          >
            + Add or clone a voice
          </button>
        </div>
      )}
    </div>
  )
}
