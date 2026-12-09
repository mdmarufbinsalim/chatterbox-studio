import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { ThemeMode } from '../../../../shared/types'
import { cx } from '../ui'

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon }
]

export function ThemeSwitch() {
  const [mode, setMode] = useState<ThemeMode>('light')

  useEffect(() => {
    window.studio.getTheme().then(setMode)
  }, [])

  const choose = (next: ThemeMode) => {
    setMode(next)
    window.studio.setTheme(next).catch(() => window.studio.getTheme().then(setMode))
  }

  return (
    <div
      className="mt-0.5 grid grid-cols-3 gap-0.5 rounded-[9px] border border-line bg-surface-2 p-0.75"
      role="radiogroup"
      aria-label="Theme"
    >
      {OPTIONS.map(({ mode: m, label, icon: Icon }) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          className={cx(
            'inline-flex h-6.5 items-center justify-center gap-1.25 rounded-md text-xs hover:text-fg',
            mode === m ? 'bg-surface text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08)]' : 'text-muted'
          )}
          title={`${label} theme`}
          onClick={() => choose(m)}
        >
          <Icon size={14} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}
