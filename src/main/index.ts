import { app, BrowserWindow, ipcMain, dialog, nativeImage, shell } from 'electron'
import { join, resolve, normalize } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'fs'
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

const APP_NAME = 'alpha-workspace'

// icon.png lives in resources/ during dev and is copied to resourcesPath (via
// electron-builder extraResources) when packaged — check both.
function resolveIconSource(): string | null {
  const candidates = [
    join(process.resourcesPath, 'icon.png'),
    join(app.getAppPath(), 'resources', 'icon.png')
  ]
  return candidates.find(existsSync) ?? null
}

// GNOME (and most Linux DEs) render a running window's taskbar/dock icon from
// the .desktop file matched via StartupWMClass, not from _NET_WM_ICON. Point
// Icon= at the absolute PNG path: it works on X11 and Wayland, dev and packaged
// (extraResources unpacks icon.png to a real file), and — unlike a themed icon
// name — GNOME re-reads it when the file changes instead of serving a stale,
// session-cached texture. The entry is rewritten on every launch so the path
// stays correct even for AppImages that mount at a fresh location each run.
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

function createWindow(): void {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.alpha.workspace')
  }

  if (process.platform === 'linux') {
    setupLinuxIcon()
  }
  const icon = loadIcon()

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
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

  if (!icon.isEmpty()) {
    mainWindow.setIcon(icon)
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  const RENDERER_URL = process.env.ELECTRON_RENDERER_URL
  if (RENDERER_URL) {
    mainWindow.loadURL(RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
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

  ipcMain.handle('settings:update', (_e, updates: Record<string, unknown>) => {
    const settings = { ...readSettings(), ...updates }
    writeSettings(settings)
    return settings
  })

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
    if (!dirPath || !existsSync(dirPath)) return []
    const resolved = resolve(normalize(dirPath))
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
    if (!filePath || !existsSync(filePath)) return ''
    try {
      const resolved = resolve(normalize(filePath))
      if (!resolved || !existsSync(resolved)) return ''
      return readFileSync(resolved, 'utf-8')
    } catch {
      return ''
    }
  })

  ipcMain.handle('fs:openPath', async (_e, filePath: string) => {
    if (!filePath || !existsSync(filePath)) return false
    try {
      await shell.openPath(filePath)
    } catch {}
    return true
  })

  ipcMain.handle('workspace:delete', (_e, id: string) => {
    const all = readWorkspaces()
    const ws = all.find((w) => w.id === id)
    const workspaces = all.filter((w) => w.id !== id)
    writeWorkspaces(workspaces)
    if (ws && !ws.hasProjectPath && ws.directory) {
      try { rmSync(ws.directory, { recursive: true, force: true }) } catch {}
    }
    return true
  })

  ipcMain.handle('workspace:update', (_e, id: string, updates: Partial<Workspace>) => {
    const workspaces = readWorkspaces()
    const idx = workspaces.findIndex((w) => w.id === id)
    if (idx === -1) throw new Error('Workspace not found')
    workspaces[idx] = { ...workspaces[idx], ...updates }
    writeWorkspaces(workspaces)
    return workspaces[idx]
  })

  ipcMain.handle('terminal:create', (_e, workspaceId: string, terminalId: string) => {
    const workspaces = readWorkspaces()
    const ws = workspaces.find((w) => w.id === workspaceId)
    const session = createTerminal(terminalId, ws?.directory)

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
  })

  ipcMain.handle('terminal:write', (_e, terminalId: string, data: string) => {
    writeToTerminal(terminalId, data)
    return true
  })

  ipcMain.handle('terminal:resize', (_e, terminalId: string, cols: number, rows: number) => {
    resizeTerminal(terminalId, cols, rows)
    return true
  })

  ipcMain.handle('terminal:kill', (_e, terminalId: string) => {
    killTerminal(terminalId)
    return true
  })
}

app.disableHardwareAcceleration()

app.whenReady().then(() => {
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
