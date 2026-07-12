import { app, BrowserWindow, ipcMain, dialog, nativeImage } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { v4 as uuid } from 'uuid'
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
}

let mainWindow: BrowserWindow | null = null

const userDataPath = app.getPath('userData')
const workspacesDir = join(userDataPath, 'workspaces')
const workspacesFile = join(userDataPath, 'workspaces.json')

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

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Alpha Workspace',
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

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
    if (mainWindow) {
      const img = nativeImage.createFromDataURL(pngDataUrl)
      mainWindow.setIcon(img)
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

  ipcMain.handle('workspace:create', (_e, name: string, directory?: string) => {
    const workspaces = readWorkspaces()
    const workspace: Workspace = {
      id: uuid(),
      name,
      directory: directory || join(workspacesDir, uuid()),
      createdAt: Date.now()
    }
    if (!existsSync(workspace.directory)) {
      mkdirSync(workspace.directory, { recursive: true })
    }
    workspaces.push(workspace)
    writeWorkspaces(workspaces)
    return workspace
  })

  ipcMain.handle('workspace:delete', (_e, id: string) => {
    const workspaces = readWorkspaces().filter((w) => w.id !== id)
    writeWorkspaces(workspaces)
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
