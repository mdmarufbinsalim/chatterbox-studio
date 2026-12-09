import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import type { ThemeMode } from '../../../shared/types'

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon }
]

export function ThemeSwitch() {
  const [mode, setMode] = useState<ThemeMode>('system')

  useEffect(() => {
    window.studio.getTheme().then(setMode)
  }, [])

  const choose = (next: ThemeMode) => {
    setMode(next)
    window.studio.setTheme(next).catch(() => window.studio.getTheme().then(setMode))
  }

  return (
    <div className="theme-switch" role="radiogroup" aria-label="Theme">
      {OPTIONS.map(({ mode: m, label, icon: Icon }) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          className={mode === m ? 'active' : ''}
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
