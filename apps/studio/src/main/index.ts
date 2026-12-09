import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron'
import { builtinVoicesDir, EngineProcess } from './engine'
import { Updater } from './updater'
import { getTheme, loadTheme, setTheme, themeBackground } from './theme'
import type { AddVoiceInput, EngineEvent, ThemeMode, Voice } from '../shared/types'

const RELEASES_URL = 'https://github.com/mdmarufbinsalim/chatterbox-studio/releases/latest'

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/

let win: BrowserWindow | null = null
const dataDir = join(app.getPath('userData'), 'data')

const send = (e: EngineEvent) => win?.webContents.send('engine:event', e)
const engine = new EngineProcess(dataDir, send)
let updater: Updater | null = null

function createWindow(): void {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 360,
    minHeight: 560,
    show: false,
    title: 'Chatterbox Studio',
    backgroundColor: themeBackground(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.on('ready-to-show', () => win?.show())
  win.on('closed', () => (win = null))

  // Links open in the system browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function audioPath(kind: string, id: string): string {
  if ((kind !== 'voices' && kind !== 'history') || !ID_RE.test(id)) throw new Error('invalid audio id')
  if (kind === 'voices' && id.startsWith('builtin-')) return join(builtinVoicesDir(), `${id}.wav`)
  return join(dataDir, kind, `${id}.wav`)
}

function registerIpc(): void {
  ipcMain.handle('engine:call', (_e, method: string, params?: Record<string, unknown>) =>
    engine.call(method, params ?? {})
  )
  ipcMain.handle('engine:state', () => engine.state)
  ipcMain.handle('engine:restart', () => engine.restart())

  ipcMain.handle('voices:add', async (_e, input: AddVoiceInput): Promise<Voice> => {
    // The UI converts uploads and recordings to WAV; hand the engine a temp file path.
    const dir = join(tmpdir(), 'chatterbox-studio')
    await mkdir(dir, { recursive: true })
    const tmp = join(dir, `voice-${randomUUID()}.wav`)
    await writeFile(tmp, Buffer.from(input.wav))
    try {
      return await engine.call<Voice>('voices.add', {
        path: tmp,
        name: input.name,
        description: input.description,
        consent: input.consent === true,
        trim: true
      })
    } finally {
      await rm(tmp, { force: true })
    }
  })

  ipcMain.handle('audio:read', async (_e, kind: string, id: string) => {
    return new Uint8Array(await readFile(audioPath(kind, id)))
  })

  ipcMain.handle('audio:save', async (_e, historyId: string, suggestedName: string) => {
    const src = audioPath('history', historyId)
    const safe = (suggestedName || 'speech').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'speech'
    const result = await dialog.showSaveDialog(win!, {
      defaultPath: join(app.getPath('music'), `${safe}.wav`),
      filters: [{ name: 'WAV audio', extensions: ['wav'] }]
    })
    if (result.canceled || !result.filePath) return null
    await copyFile(src, result.filePath)
    return result.filePath
  })

  ipcMain.handle('app:openData', () => shell.openPath(dataDir))

  ipcMain.handle('theme:get', () => getTheme())
  ipcMain.handle('theme:set', (_e, mode: ThemeMode) => setTheme(mode))

  ipcMain.handle('update:state', () => updater!.state)
  ipcMain.handle('update:check', () => updater!.check())
  ipcMain.handle('update:now', () => updater!.updateNow())
  ipcMain.handle('update:releases', () => shell.openExternal(RELEASES_URL))
}

app.whenReady().then(() => {
  loadTheme()
  // Allow the microphone (for recording voices); deny everything else.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media'))
  updater = new Updater(
    (data) => send({ event: 'update', data }),
    () => engine.stopAndWait(),
    () => engine.start()
  )
  registerIpc()
  engine.start()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  engine.stop()
  app.quit()
})

app.on('before-quit', () => engine.stop())
