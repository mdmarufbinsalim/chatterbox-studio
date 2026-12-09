// In-app updates from GitHub Releases (Windows NSIS installer, Linux AppImage and .deb).
// Checks quietly at startup and every few hours; downloads only when the user clicks "Update now".

import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import electronUpdater, { type ProgressInfo, type UpdateDownloadedEvent, type UpdateInfo } from 'electron-updater'
import type { UpdateState } from '../shared/types'

const { autoUpdater } = electronUpdater

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000
const FIRST_CHECK_DELAY_MS = 15 * 1000

/** electron-builder writes resources/package-type ("deb", "rpm", ...) into Linux packages. */
function isDebInstall(): boolean {
  if (process.platform !== 'linux' || !app.isPackaged) return false
  const marker = join(process.resourcesPath, 'package-type')
  try {
    return existsSync(marker) && readFileSync(marker, 'utf8').trim() === 'deb'
  } catch {
    return false
  }
}

/** Run `pkexec dpkg -i file` without a shell. Resolves with the exit code and the tail of stderr. */
function pkexecDpkg(file: string): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('pkexec', ['--disable-internal-agent', '/usr/bin/dpkg', '-i', file], {
      stdio: ['ignore', 'ignore', 'pipe']
    })
    let stderr = ''
    child.stderr.on('data', (d: Buffer) => (stderr = (stderr + d.toString()).slice(-2000)))
    child.on('error', (err) => resolve({ code: -1, stderr: err.message }))
    child.on('close', (code) => resolve({ code: code ?? -1, stderr }))
  })
}

function notesText(info: UpdateInfo): string {
  const raw = info.releaseNotes
  const text = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.map((n) => n.note ?? '').join('\n') : ''
  // GitHub sends HTML. Keep plain text only; the UI never renders HTML from the network.
  return text
    .replace(/<\/(p|li|h\d|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export class Updater {
  state: UpdateState
  private installAfterDownload = false
  private downloadedFile: string | null = null
  private readonly deb = isDebInstall()

  constructor(
    private readonly emit: (s: UpdateState) => void,
    private readonly beforeInstall: () => Promise<void>,
    private readonly installAborted: () => void
  ) {
    this.state = app.isPackaged
      ? { phase: 'idle', current: app.getVersion() }
      : { phase: 'unsupported', current: app.getVersion(), reason: 'Updates work in installed builds, not in development.' }

    if (!app.isPackaged) return

    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false
    autoUpdater.allowPrerelease = false
    autoUpdater.logger = null

    autoUpdater.on('checking-for-update', () => this.set({ phase: 'checking' }))
    autoUpdater.on('update-not-available', () => this.set({ phase: 'up-to-date', checkedAt: Date.now() }))
    autoUpdater.on('update-available', (info: UpdateInfo) => {
      const size = info.files?.reduce((max, f) => Math.max(max, f.size ?? 0), 0) || null
      this.set({
        phase: 'available',
        version: info.version,
        notes: notesText(info),
        releaseDate: info.releaseDate,
        size
      })
    })
    autoUpdater.on('download-progress', (p: ProgressInfo) => {
      this.set({
        phase: 'downloading',
        version: this.version(),
        percent: p.percent,
        transferred: p.transferred,
        total: p.total,
        bytesPerSecond: p.bytesPerSecond
      })
    })
    autoUpdater.on('update-downloaded', (info: UpdateDownloadedEvent) => {
      this.downloadedFile = info.downloadedFile
      this.set({ phase: 'ready', version: info.version })
      if (this.installAfterDownload) void this.install()
    })
    autoUpdater.on('error', (err: Error) => {
      this.installAfterDownload = false
      this.set({ phase: 'error', message: friendlyError(err) })
    })

    setTimeout(() => this.check(), FIRST_CHECK_DELAY_MS)
    setInterval(() => {
      // Skip while a downloaded update is waiting for "Try again" (an error with a version).
      const s = this.state
      if (s.phase === 'idle' || s.phase === 'up-to-date' || (s.phase === 'error' && !s.version)) this.check()
    }, CHECK_EVERY_MS)
  }

  private version(): string {
    return ('version' in this.state && this.state.version) || ''
  }

  private set(next: Partial<UpdateState> & { phase: UpdateState['phase'] }): void {
    this.state = { current: app.getVersion(), ...next } as UpdateState
    this.emit(this.state)
  }

  async check(): Promise<UpdateState> {
    if (!app.isPackaged) return this.state
    if (this.state.phase === 'downloading' || this.state.phase === 'ready' || this.state.phase === 'installing') {
      return this.state
    }
    try {
      await autoUpdater.checkForUpdates()
    } catch (err) {
      this.set({ phase: 'error', message: friendlyError(err as Error) })
    }
    return this.state
  }

  /** "Update now": download (if needed), then restart into the new version. */
  async updateNow(): Promise<void> {
    if (!app.isPackaged) return
    if (this.state.phase === 'ready') return this.install()
    // A downloaded .deb whose install failed (e.g. the password prompt was closed): just retry the install.
    if (this.state.phase === 'error' && this.state.version && this.downloadedFile) return this.install()
    if (this.state.phase !== 'available' && this.state.phase !== 'error') return
    this.installAfterDownload = true
    this.set({ phase: 'downloading', version: this.version(), percent: 0, transferred: 0, total: 0, bytesPerSecond: 0 })
    try {
      await autoUpdater.downloadUpdate()
    } catch (err) {
      this.installAfterDownload = false
      this.set({ phase: 'error', message: friendlyError(err as Error) })
    }
  }

  private async install(): Promise<void> {
    this.set({ phase: 'installing', version: this.version() })
    // Stop the engine first: on Windows a running cbx-engine.exe would block the installer.
    await this.beforeInstall()
    if (this.deb && this.downloadedFile) return this.installDeb(this.downloadedFile)
    // Windows: run the installer silently, then relaunch. Linux: replace the AppImage / install the .deb.
    setImmediate(() => autoUpdater.quitAndInstall(true, true))
    // If we are still running a while later, the install did not happen (for example the
    // password prompt for the .deb was cancelled): bring the engine back and say so.
    setTimeout(() => {
      if (this.state.phase !== 'installing') return
      this.installAborted()
      this.set({ phase: 'ready', version: this.version() })
      this.emitError('The update was downloaded but not installed. Try again, or install it from GitHub.')
    }, 20000)
  }

  /**
   * .deb installs: run dpkg through pkexec ourselves instead of electron-updater's DebUpdater.
   * Its version swallows a closed password prompt, runs a second, unrelated `apt-get -f` prompt,
   * and then reports "pkexec exited with code 127".
   */
  private async installDeb(file: string): Promise<void> {
    const version = this.version()
    const { code, stderr } = await pkexecDpkg(file)
    if (code === 0) {
      app.relaunch()
      app.exit(0)
      return
    }
    this.installAborted()
    // pkexec: 126 = prompt dismissed, 127 = not authorized (also what a closed prompt gives here).
    const message =
      code === 126 || code === 127
        ? 'Install cancelled: the password prompt was closed. Click Try again.'
        : code === -1
          ? `Could not start the installer: ${stderr.trim() || 'pkexec not found'}. Install it manually with: sudo apt install "${file}"`
          : `The installer failed (dpkg exit code ${code}). Install it manually with: sudo apt install "${file}"`
    this.set({ phase: 'error', message, version })
  }

  private emitError(message: string): void {
    this.set({ phase: 'error', message })
  }
}

function friendlyError(err: Error): string {
  const msg = err?.message || String(err)
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|net::ERR_/i.test(msg)) {
    return 'Could not reach GitHub. Check your internet connection.'
  }
  if (/latest(-linux)?\.yml/i.test(msg) && /404/.test(msg)) {
    return 'The latest release has no update information yet.'
  }
  if (/APPIMAGE env is not defined/i.test(msg)) {
    return 'This copy was not started from an AppImage, so it cannot update itself. Download the new version from GitHub.'
  }
  return msg.split('\n')[0].slice(0, 200)
}
