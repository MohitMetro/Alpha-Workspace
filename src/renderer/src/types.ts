export interface FileEntry {
  name: string
  path: string
  isDir: boolean
}

export interface Workspace {
  id: string
  name: string
  directory: string
  createdAt: number
  hasProjectPath?: boolean
  group?: string
}

export interface TerminalTab {
  id: string
  name: string
  workspaceId: string
  cwd?: string
}

export type ThemeType = 'neon-noir' | 'dracula' | 'light' | 'oceanic' | 'monokai' | 'cyberpunk' | 'one-dark' | 'github-dark' | 'github-light' | 'nord' | 'synthwave84' | 'chrono-obsidian' | 'catppuccin' | 'tokyo-night' | 'ayu-mirage' | 'everforest' | 'rose-pine'

export interface TerminalProfile {
  name: string
  command: string
  args: string[]
  icon?: string
}

export interface Settings {
  theme: ThemeType
  fontSize: number
  cursorStyle: 'block' | 'underline' | 'bar'
  profiles: TerminalProfile[]
  opacity?: number
  hideTabBar?: boolean
}

export type SplitDir = 'h' | 'v'
export type DropZone = 'left' | 'right' | 'top' | 'bottom' | 'center'

export interface PaneNode {
  type: 'pane'
  id: string
  terminalId: string
}

export interface SplitNode {
  type: 'split'
  id: string
  dir: SplitDir
  children: [LayoutNode, LayoutNode]
  weights: [number, number]
}

export type LayoutNode = PaneNode | SplitNode

export interface ElectronAPI {
  isWindows: boolean
  pathSeparator: string
  app: {
    setIcon: (pngDataUrl: string) => Promise<void>
    getHomeDir: () => Promise<string>
  }
  dialog: {
    selectDirectory: () => Promise<string | null>
  }
  window: {
    minimize: () => Promise<void>
    maximize: () => Promise<void>
    close: () => Promise<void>
  }
  workspace: {
    list: () => Promise<Workspace[]>
    create: (name: string, directory?: string) => Promise<Workspace>
    delete: (id: string) => Promise<boolean>
    update: (id: string, updates: Partial<Workspace>) => Promise<Workspace>
  }
  settings: {
    get: () => Promise<Settings>
    update: (updates: Partial<Settings>) => Promise<Settings>
    /** Synchronous write-to-disk, used by the renderer's beforeunload flush. */
    flush: (updates: Partial<Settings>) => void
  }
  terminal: {
    create: (workspaceId: string, terminalId: string, profileCommand?: string, profileArgs?: string[]) => Promise<boolean>
    write: (terminalId: string, data: string) => Promise<boolean>
    resize: (terminalId: string, cols: number, rows: number) => Promise<boolean>
    kill: (terminalId: string) => Promise<boolean>
    onData: (callback: (terminalId: string, data: string) => void) => () => void
    onExit: (callback: (terminalId: string, exitCode: number, signal: number) => void) => () => void;
    onError: (callback: (terminalId: string, message: string) => void) => () => void;
  }
  fs: {
    readdir: (dirPath: string) => Promise<FileEntry[]>
    readfile: (filePath: string) => Promise<string>
    openPath: (filePath: string) => Promise<void>
    writefile: (filePath: string, content: string) => Promise<boolean>
    mkdir: (dirPath: string) => Promise<boolean>
    delete: (targetPath: string) => Promise<boolean>
  }
  git: {
    branch: (workspacePath: string) => Promise<string | null>
  }
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
