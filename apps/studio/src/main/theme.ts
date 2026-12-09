import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme } from 'electron'
import type { ThemeMode } from '../shared/types'

const MODES: ThemeMode[] = ['system', 'light', 'dark']
const file = () => join(app.getPath('userData'), 'settings.json')

function readSettings(): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(file(), 'utf8'))
  } catch {
    return {}
  }
}

/** Window background matching the renderer's --bg, so there is no flash on open. */
export const themeBackground = () => (nativeTheme.shouldUseDarkColors ? '#111114' : '#f7f7f8')

export function getTheme(): ThemeMode {
  return nativeTheme.themeSource as ThemeMode
}

/** Apply the saved choice. Call once before the first window opens. */
export function loadTheme(): void {
  const saved = readSettings().theme
  // Light by default; the user can switch to Dark or follow the system.
  nativeTheme.themeSource = MODES.includes(saved as ThemeMode) ? (saved as ThemeMode) : 'light'
  // Keep window backgrounds in step when the system theme flips while on "system".
  nativeTheme.on('updated', () => {
    for (const w of BrowserWindow.getAllWindows()) w.setBackgroundColor(themeBackground())
  })
}

export function setTheme(mode: ThemeMode): ThemeMode {
  if (!MODES.includes(mode)) throw new Error('invalid theme')
  nativeTheme.themeSource = mode
  try {
    writeFileSync(file(), JSON.stringify({ ...readSettings(), theme: mode }, null, 2))
  } catch {
    // Not fatal: the choice still applies for this session.
  }
  return mode
}
