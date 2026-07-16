import { app, BrowserWindow, ipcMain, dialog, nativeImage, shell, session } from 'electron'
import { join, resolve, normalize, sep } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, realpathSync, statSync } from 'fs'
import { v4 as uuid } from 'uuid'
import { homedir } from 'os'
import { execSync } from 'child_process'
import {
  createTerminal,
  writeToTerminal,
  resizeTerminal,
  killTerminal,
  listTerminals
} from './terminal'

interface Workspace {
  id: string
  name: string
  directory: string
  createdAt: number
  hasProjectPath?: boolean
}

let mainWindow: BrowserWindow | null = null

const userDataPath = app.getPath('userData')
const workspacesDir = join(userDataPath, 'workspaces')
const workspacesFile = join(userDataPath, 'workspaces.json')
const settingsFile = join(userDataPath, 'settings.json')
const windowStateFile = join(userDataPath, 'window-state.json')

const APP_NAME = 'alpha-workspace'

const MAX_FILE_SIZE = 5 * 1024 * 1024

const CSP_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; font-src 'self' data:; connect-src 'self'"

function getWorkspaceRoots(): Set<string> {
  const roots = new Set<string>()
  for (const ws of readWorkspaces()) {
    try {
      roots.add(realpathSync(ws.directory))
    } catch {
      // directory may not exist yet; skip it
    }
  }
  return roots
}

function isWithinWorkspaceRoots(resolved: string, roots: Set<string>): boolean {
  if (roots.size === 0) return true
  for (const root of roots) {
    if (resolved === root || resolved.startsWith(root + sep)) return true
  }
  return false
}

function hasNullByte(p: string): boolean {
  return p.includes('\u0000')
}

function safeResolve(p: string): string {
  return resolve(normalize(p))
}

function resolveIconSource(): string | null {
  const candidates = [
    join(process.resourcesPath, 'icon.png'),
    join(app.getAppPath(), 'resources', 'icon.png')
  ]
  return candidates.find(existsSync) ?? null
}

function setupLinuxIcon(): void {
  try {
    const src = resolveIconSource()
    if (!src) return

    const desktopDir = join(homedir(), '.local/share/applications')
    mkdirSync(desktopDir, { recursive: true })
    const exec = app.isPackaged
      ? `"${process.execPath}" --no-sandbox`
      : `"${process.execPath}" "${app.getAppPath()}"`
    writeFileSync(join(desktopDir, `${APP_NAME}.desktop`), `[Desktop Entry]
Type=Application
Name=Alpha Workspace
Comment=A workspace manager with multiple embedded terminals
Exec=${exec}
Icon=${src}
Terminal=false
Categories=Development;Utility;
StartupWMClass=${APP_NAME}
StartupNotify=true
`)
    execSync(`update-desktop-database "${desktopDir}"`, { stdio: 'ignore', timeout: 3000 })
  } catch {}
}

function loadIcon(): nativeImage {
  const src = resolveIconSource()
  return src ? nativeImage.createFromPath(src) : nativeImage.createEmpty()
}

function ensureWorkspacesFile(): void {
  if (!existsSync(workspacesDir)) {
    mkdirSync(workspacesDir, { recursive: true })
  }
  if (!existsSync(workspacesFile)) {
    writeFileSync(workspacesFile, '[]', 'utf-8')
  }
}

function readWorkspaces(): Workspace[] {
  ensureWorkspacesFile()
  try {
    const raw = readFileSync(workspacesFile, 'utf-8')
    return JSON.parse(raw) as Workspace[]
  } catch {
    return []
  }
}

function writeWorkspaces(workspaces: Workspace[]): void {
  writeFileSync(workspacesFile, JSON.stringify(workspaces, null, 2), 'utf-8')
}

function ensureSettingsFile(): void {
  if (!existsSync(settingsFile)) {
    writeFileSync(settingsFile, JSON.stringify({ theme: 'neon-noir', fontSize: 13 }, null, 2), 'utf-8')
  }
}

function readSettings(): Record<string, unknown> {
  ensureSettingsFile()
  try {
    const raw = readFileSync(settingsFile, 'utf-8')
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { theme: 'neon-noir', fontSize: 13 }
    }
    return parsed
  } catch {
    return { theme: 'neon-noir', fontSize: 13 }
  }
}

function writeSettings(settings: Record<string, unknown>): void {
  writeFileSync(settingsFile, JSON.stringify(settings, null, 2), 'utf-8')
}

interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  isMaximized: boolean
}

function readWindowState(): WindowState {
  try {
    if (existsSync(windowStateFile)) {
      const raw = readFileSync(windowStateFile, 'utf-8')
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && typeof parsed.width === 'number' && typeof parsed.height === 'number') {
        return parsed as WindowState
      }
    }
  } catch {}
  return { width: 1200, height: 800, isMaximized: false }
}

function writeWindowState(state: WindowState): void {
  try {
    writeFileSync(windowStateFile, JSON.stringify(state, null, 2), 'utf-8')
  } catch {}
}

function createWindow(): void {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.alpha.workspace')
  }

  if (process.platform === 'linux') {
    setupLinuxIcon()
  }
  const icon = loadIcon()

  const savedState = readWindowState()
  mainWindow = new BrowserWindow({
    x: savedState.x,
    y: savedState.y,
    width: savedState.width,
    height: savedState.height,
    minWidth: 800,
    minHeight: 600,
    title: 'Alpha Workspace',
    frame: false,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (savedState.isMaximized) {
    mainWindow.maximize()
  }

  if (!icon.isEmpty()) {
    mainWindow.setIcon(icon)
  }

  const RENDERER_URL = process.env.ELECTRON_RENDERER_URL
  let effectiveUrl: string | null = null
  if (RENDERER_URL) {
    try {
      const parsed = new URL(RENDERER_URL)
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        effectiveUrl = RENDERER_URL
      }
    } catch {
      effectiveUrl = null
    }
  }

  const webContents = mainWindow.webContents

  webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  webContents.on('will-navigate', (event, url) => {
    const isDevServer = !!effectiveUrl && url.startsWith(effectiveUrl)
    const isLocalFile = url.startsWith('file://')
    if (!isDevServer && !isLocalFile) {
      event.preventDefault()
    }
  })

  mainWindow.on('closed', () => {
    for (const id of listTerminals()) {
      killTerminal(id)
    }
    mainWindow = null
  })

  let stateSaveTimer: ReturnType<typeof setTimeout> | undefined
  const saveWindowState = () => {
    if (stateSaveTimer) clearTimeout(stateSaveTimer)
    stateSaveTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return
      const bounds = mainWindow.getBounds()
      writeWindowState({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized: mainWindow.isMaximized()
      })
    }, 500)
  }

  mainWindow.on('resize', saveWindowState)
  mainWindow.on('move', saveWindowState)
  mainWindow.on('maximize', saveWindowState)
  mainWindow.on('unmaximize', saveWindowState)

  if (effectiveUrl) {
    mainWindow.loadURL(effectiveUrl)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function wrapIpc<T>(fn: (...args: any[]) => T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]): T => {
    try {
      return fn(...args)
    } catch (err) {
      console.error('[IPC Error]', err)
      throw err
    }
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('dialog:selectDirectory', async () => {
    if (!mainWindow) return null
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('app:getHomeDir', () => {
    return require('os').homedir()
  })

  ipcMain.handle('app:setIcon', (_e, pngDataUrl: string) => {
    if (mainWindow && pngDataUrl) {
      try {
        const img = nativeImage.createFromDataURL(pngDataUrl)
        if (!img.isEmpty()) mainWindow.setIcon(img)
      } catch {}
    }
  })

  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.handle('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })

  ipcMain.handle('window:close', () => {
    mainWindow?.close()
  })

  ipcMain.handle('workspace:list', () => {
    return readWorkspaces()
  })

  ipcMain.handle('settings:get', () => {
    return readSettings()
  })

  ipcMain.handle('settings:update', wrapIpc((updates: Record<string, unknown>) => {
    const settings = { ...readSettings(), ...updates }
    writeSettings(settings)
    return settings
  }))

  ipcMain.handle('workspace:create', (_e, name: string, directory?: string) => {
    const trimmed = (name || '').trim().slice(0, 100)
    if (!trimmed) throw new Error('Workspace name is required')
    const workspaces = readWorkspaces()
    const workspace: Workspace = {
      id: uuid(),
      name: trimmed,
      directory: directory || join(workspacesDir, uuid()),
      createdAt: Date.now(),
      hasProjectPath: !!directory
    }
    if (!existsSync(workspace.directory)) {
      mkdirSync(workspace.directory, { recursive: true })
    }
    workspaces.push(workspace)
    writeWorkspaces(workspaces)
    return workspace
  })

  ipcMain.handle('fs:readdir', (_e, dirPath: string) => {
    if (!dirPath) return []
    if (hasNullByte(dirPath)) {
      throw new Error('Invalid path')
    }
    const resolved = safeResolve(dirPath)
    if (!resolved || !existsSync(resolved)) return []
    try {
      const entries = readdirSync(resolved, { withFileTypes: true })
      return entries
        .filter((entry) => entry.name !== 'node_modules' && entry.name !== '.git')
        .map((entry) => ({
          name: entry.name,
          path: join(resolved, entry.name),
          isDir: entry.isDirectory()
        }))
    } catch {
      return []
    }
  })

  ipcMain.handle('fs:readfile', (_e, filePath: string) => {
    if (!filePath) return ''
    if (hasNullByte(filePath)) {
      throw new Error('Invalid path')
    }
    const resolved = safeResolve(filePath)
    if (!resolved || !existsSync(resolved)) return ''
    const roots = getWorkspaceRoots()
    if (!isWithinWorkspaceRoots(resolved, roots)) {
      throw new Error('Access denied: file is outside workspace roots')
    }
    try {
      const size = statSync(resolved).size
      if (size > MAX_FILE_SIZE) {
        throw new Error(`File too large to read (max ${MAX_FILE_SIZE} bytes)`)
      }
      return readFileSync(resolved, 'utf-8')
    } catch (err) {
      if (err instanceof Error && /too large|outside workspace|Invalid path/.test(err.message)) {
        throw err
      }
      return ''
    }
  })

  ipcMain.handle('fs:openPath', async (_e, filePath: string) => {
    if (!filePath) return false
    if (hasNullByte(filePath)) {
      throw new Error('Invalid path')
    }
    try {
      const resolved = safeResolve(filePath)
      if (!resolved || !existsSync(resolved)) return false
      const roots = getWorkspaceRoots()
      if (!isWithinWorkspaceRoots(resolved, roots)) {
        throw new Error('Access denied: file is outside workspace roots')
      }
      await shell.openPath(resolved)
    } catch (err) {
      if (err instanceof Error && /Invalid path|outside workspace/.test(err.message)) {
        throw err
      }
      return false
    }
    return true
  })

  ipcMain.handle('fs:writefile', wrapIpc((filePath: string, content: string) => {
    if (!filePath) throw new Error('File path is required')
    if (hasNullByte(filePath)) throw new Error('Invalid path')
    const resolved = safeResolve(filePath)
    if (!resolved) throw new Error('Invalid path')
    const roots = getWorkspaceRoots()
    if (!isWithinWorkspaceRoots(resolved, roots)) {
      throw new Error('Access denied: file is outside workspace roots')
    }
    writeFileSync(resolved, content, 'utf-8')
    return true
  }))

  ipcMain.handle('fs:mkdir', wrapIpc((dirPath: string) => {
    if (!dirPath) throw new Error('Directory path is required')
    if (hasNullByte(dirPath)) throw new Error('Invalid path')
    const resolved = safeResolve(dirPath)
    if (!resolved) throw new Error('Invalid path')
    const roots = getWorkspaceRoots()
    if (!isWithinWorkspaceRoots(resolved, roots)) {
      throw new Error('Access denied: directory is outside workspace roots')
    }
    mkdirSync(resolved, { recursive: true })
    return true
  }))

  ipcMain.handle('fs:delete', wrapIpc((targetPath: string) => {
    if (!targetPath) throw new Error('Path is required')
    if (hasNullByte(targetPath)) throw new Error('Invalid path')
    const resolved = safeResolve(targetPath)
    if (!resolved || !existsSync(resolved)) throw new Error('Path does not exist')
    const roots = getWorkspaceRoots()
    if (!isWithinWorkspaceRoots(resolved, roots)) {
      throw new Error('Access denied: path is outside workspace roots')
    }
    rmSync(resolved, { recursive: true, force: true })
    return true
  }))

  ipcMain.handle('workspace:delete', wrapIpc((id: string) => {
    const all = readWorkspaces()
    const ws = all.find((w) => w.id === id)
    const workspaces = all.filter((w) => w.id !== id)
    writeWorkspaces(workspaces)
    if (ws && !ws.hasProjectPath && ws.directory) {
      try { rmSync(ws.directory, { recursive: true, force: true }) } catch {}
    }
    return true
  }))

  ipcMain.handle('workspace:update', wrapIpc((id: string, updates: Partial<Workspace>) => {
    const workspaces = readWorkspaces()
    const idx = workspaces.findIndex((w) => w.id === id)
    if (idx === -1) throw new Error('Workspace not found')
    if (updates.name !== undefined) {
      const trimmed = updates.name.trim().slice(0, 100)
      if (!trimmed) throw new Error('Workspace name is required')
      workspaces[idx].name = trimmed
    }
    writeWorkspaces(workspaces)
    return workspaces[idx]
  }))

  ipcMain.handle('terminal:create', wrapIpc((workspaceId: string, terminalId: string, profileCommand?: string, profileArgs?: string[]) => {
    const workspaces = readWorkspaces()
    const ws = workspaces.find((w) => w.id === workspaceId)
    const session = createTerminal(terminalId, ws?.directory, profileCommand, profileArgs)

    if (!session.ipcReady) {
      session.emitter.on('data', (data: string) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal:data', terminalId, data)
        }
      })

      session.emitter.on('exit', ({ exitCode, signal }) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('terminal:exit', terminalId, exitCode, signal)
        }
      })

      session.ipcReady = true
    }

    return true
  }))

  ipcMain.handle('terminal:write', wrapIpc((terminalId: string, data: string) => {
    writeToTerminal(terminalId, data)
    return true
  }))

  ipcMain.handle('terminal:resize', wrapIpc((terminalId: string, cols: number, rows: number) => {
    resizeTerminal(terminalId, cols, rows)
    return true
  }))

  ipcMain.handle('terminal:kill', wrapIpc((terminalId: string) => {
    killTerminal(terminalId)
    return true
  }))

  ipcMain.handle('git:branch', wrapIpc(async (workspacePath: string) => {
    const { execFile } = await import('child_process')
    const { promisify } = await import('util')
    const execFileAsync = promisify(execFile)
    try {
      const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: workspacePath, timeout: 3000 })
      return stdout.trim()
    } catch {
      return null
    }
  }))

  ipcMain.handle('workspace:export', wrapIpc(async (id: string) => {
    const workspaces = readWorkspaces()
    const ws = workspaces.find((w) => w.id === id)
    if (!ws) throw new Error('Workspace not found')
    return JSON.stringify(ws, null, 2)
  }))

  ipcMain.handle('workspace:import', wrapIpc(async (jsonStr: string) => {
    const data = JSON.parse(jsonStr) as Workspace
    if (!data.name || !data.id) throw new Error('Invalid workspace JSON')
    const workspaces = readWorkspaces()
    if (workspaces.some((w) => w.id === data.id)) {
      data.id = crypto.randomUUID()
    }
    workspaces.push(data)
    writeWorkspaces(workspaces)
    return data
  }))
}

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-software-rasterizer')

process.on('uncaughtException', (err) => {
  console.error('[Fatal]', err)
})

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]', reason)
})

app.whenReady().then(() => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.url.startsWith('file://')) {
      const responseHeaders = { ...details.responseHeaders }
      responseHeaders['Content-Security-Policy'] = [CSP_POLICY]
      callback({ responseHeaders })
    } else {
      callback({ responseHeaders: details.responseHeaders })
    }
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  for (const id of listTerminals()) {
    killTerminal(id)
  }
})
