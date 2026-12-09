// Starts the Python engine as a child process and talks to it with JSON lines over stdin/stdout.

import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { app } from 'electron'
import type { EngineEvent, EngineState } from '../shared/types'

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void }

const isWin = process.platform === 'win32'

/** Where the engine executable lives: bundled in the app, or the dev virtualenv in the monorepo. */
export function engineCommand(): { cmd: string; args: string[] } {
  if (process.env.CBX_ENGINE) return { cmd: process.env.CBX_ENGINE, args: [] }
  if (app.isPackaged) {
    const exe = join(process.resourcesPath, 'engine', isWin ? 'cbx-engine.exe' : 'cbx-engine')
    return { cmd: exe, args: [] }
  }
  const venv = resolve(app.getAppPath(), '..', '..', 'packages', 'engine', '.venv')
  const exe = isWin ? join(venv, 'Scripts', 'cbx.exe') : join(venv, 'bin', 'cbx')
  return { cmd: exe, args: [] }
}

/** Read-only voices shipped with the app (manifest.json plus one WAV each). */
export function builtinVoicesDir(): string {
  return app.isPackaged ? join(process.resourcesPath, 'voices') : join(app.getAppPath(), 'resources', 'voices')
}

export class EngineProcess {
  private child: ChildProcessWithoutNullStreams | null = null
  private pending = new Map<number, Pending>()
  private nextId = 1
  private stderrTail: string[] = []
  private stopping = false
  state: EngineState = { phase: 'starting' }

  constructor(
    private readonly dataDir: string,
    private readonly emit: (e: EngineEvent) => void
  ) {}

  start(): void {
    const { cmd, args } = engineCommand()
    this.stopping = false
    this.setState({ phase: 'starting' })
    if (!existsSync(cmd)) {
      this.setState({
        phase: 'crashed',
        message: `Engine not found at ${cmd}`,
        log: app.isPackaged
          ? 'The app install looks incomplete. Reinstall Chatterbox Studio.'
          : 'Run `pnpm setup` in the repo root to create the engine environment.'
      })
      return
    }

    const env: NodeJS.ProcessEnv = { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' }
    if (app.isPackaged && !process.env.HF_HOME) {
      // Keep downloaded models with the app's data so uninstalling cleans them up too.
      env.HF_HOME = join(app.getPath('userData'), 'models')
    }

    const workerArgs = ['worker', '--data-dir', this.dataDir]
    const voices = builtinVoicesDir()
    if (existsSync(join(voices, 'manifest.json'))) workerArgs.push('--builtin-voices', voices)
    const child = spawn(cmd, [...args, ...workerArgs], {
      env,
      windowsHide: true
    })
    this.child = child

    createInterface({ input: child.stdout }).on('line', (line) => this.onLine(line))
    createInterface({ input: child.stderr }).on('line', (line) => {
      this.stderrTail.push(line)
      if (this.stderrTail.length > 80) this.stderrTail.shift()
      if (!app.isPackaged) console.log('[engine]', line)
    })

    child.on('error', (err) => this.onExit(child, `Could not start the engine: ${err.message}`))
    child.on('exit', (code, signal) => this.onExit(child, `The engine stopped (code ${code ?? signal}).`))
  }

  private setState(state: EngineState): void {
    this.state = state
    this.emit({ event: 'state', data: state })
  }

  private onLine(line: string): void {
    let msg: { id?: number; result?: unknown; error?: string; event?: string; data?: unknown }
    try {
      msg = JSON.parse(line)
    } catch {
      return // not a protocol line
    }
    if (typeof msg.id === 'number') {
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      if (msg.error !== undefined) p.reject(new Error(msg.error))
      else p.resolve(msg.result)
      return
    }
    if (msg.event) {
      const event = msg as EngineEvent
      if (event.event === 'ready' || event.event === 'status') {
        this.state = { phase: 'ready', status: event.data }
        if (event.event === 'ready') this.emit({ event: 'state', data: this.state })
      }
      this.emit(event)
    }
  }

  private onExit(child: ChildProcessWithoutNullStreams, message: string): void {
    if (this.child !== child) return // an older process we already replaced
    this.child = null
    for (const p of this.pending.values()) p.reject(new Error('The engine stopped.'))
    this.pending.clear()
    if (this.stopping) return
    this.setState({ phase: 'crashed', message, log: this.stderrTail.join('\n') })
  }

  call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    if (!this.child || this.state.phase !== 'ready') {
      return Promise.reject(new Error('The engine is not running.'))
    }
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      this.child!.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    })
  }

  stop(): void {
    this.stopping = true
    const child = this.child
    if (!child) return
    child.stdin.end() // the engine exits when its input closes
    const timer = setTimeout(() => child.kill(), 3000)
    child.once('exit', () => clearTimeout(timer))
  }

  /** Stop the engine and wait until the process has exited (kills it after 5 s). */
  stopAndWait(): Promise<void> {
    const child = this.child
    if (!child) return Promise.resolve()
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL')
        resolve()
      }, 5000)
      child.once('exit', () => {
        clearTimeout(timer)
        resolve()
      })
      this.stop()
    })
  }

  restart(): void {
    this.stop()
    this.child = null
    for (const p of this.pending.values()) p.reject(new Error('The engine restarted.'))
    this.pending.clear()
    setTimeout(() => this.start(), 300)
  }
}
