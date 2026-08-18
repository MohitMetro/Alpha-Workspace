import { contextBridge, ipcRenderer } from 'electron'

const api = {
  isWindows: process.platform === 'win32',
  pathSeparator: process.platform === 'win32' ? '\\' : '/',
  app: {
    setIcon: (pngDataUrl: string) => ipcRenderer.invoke('app:setIcon', pngDataUrl),
    getHomeDir: () => ipcRenderer.invoke('app:getHomeDir')
  },
  dialog: {
    selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory')
  },
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close')
  },
  workspace: {
    list: () => ipcRenderer.invoke('workspace:list'),
    create: (name: string, directory?: string) => ipcRenderer.invoke('workspace:create', name, directory),
    delete: (id: string) => ipcRenderer.invoke('workspace:delete', id),
    update: (id: string, updates: Record<string, unknown>) =>
      ipcRenderer.invoke('workspace:update', id, updates)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (updates: Record<string, unknown>) => ipcRenderer.invoke('settings:update', updates),
    // Synchronous — for beforeunload flush; blocks until main writes the file.
    flush: (updates: Record<string, unknown>) => ipcRenderer.sendSync('settings:flush', updates)
  },
  terminal: {
    create: (workspaceId: string, terminalId: string, profileCommand?: string, profileArgs?: string[]) =>
      ipcRenderer.invoke('terminal:create', workspaceId, terminalId, profileCommand, profileArgs),
    write: (terminalId: string, data: string) =>
      ipcRenderer.invoke('terminal:write', terminalId, data),
    resize: (terminalId: string, cols: number, rows: number) =>
      ipcRenderer.invoke('terminal:resize', terminalId, cols, rows),
    kill: (terminalId: string) =>
      ipcRenderer.invoke('terminal:kill', terminalId),
    onData: (callback: (terminalId: string, data: string) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, terminalId: string, data: string) =>
        callback(terminalId, data)
      ipcRenderer.on('terminal:data', listener)
      return () => { ipcRenderer.removeListener('terminal:data', listener) }
    },
    onExit: (callback: (terminalId: string, exitCode: number, signal: number) => void) => {
      const listener = (
        _e: Electron.IpcRendererEvent,
        terminalId: string,
        exitCode: number,
        signal: number
      ) => callback(terminalId, exitCode, signal)
      ipcRenderer.on('terminal:exit', listener)
      return () => { ipcRenderer.removeListener('terminal:exit', listener) }
    },
    onError: (callback: (terminalId: string, message: string) => void) => {
      const listener = (
        _e: Electron.IpcRendererEvent,
        terminalId: string,
        message: string
      ) => callback(terminalId, message)
      ipcRenderer.on('terminal:error', listener)
      return () => { ipcRenderer.removeListener('terminal:error', listener) }
    }
  },
  fs: {
    readdir: (dirPath: string) => ipcRenderer.invoke('fs:readdir', dirPath),
    readfile: (filePath: string) => ipcRenderer.invoke('fs:readfile', filePath),
    openPath: (filePath: string) => ipcRenderer.invoke('fs:openPath', filePath),
    writefile: (filePath: string, content: string) => ipcRenderer.invoke('fs:writefile', filePath, content),
    mkdir: (dirPath: string) => ipcRenderer.invoke('fs:mkdir', dirPath),
    delete: (targetPath: string) => ipcRenderer.invoke('fs:delete', targetPath)
  },
  git: {
    branch: (workspacePath: string) => ipcRenderer.invoke('git:branch', workspacePath)
  }
}

contextBridge.exposeInMainWorld('electronAPI', api)
