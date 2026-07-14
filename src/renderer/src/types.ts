export interface Workspace {
  id: string
  name: string
  directory: string
  createdAt: number
}

export interface TerminalTab {
  id: string
  name: string
  workspaceId: string
}

export type ThemeType = 'neon-noir' | 'dracula' | 'light' | 'oceanic' | 'monokai' | 'cyberpunk' | 'one-dark' | 'github-dark' | 'github-light' | 'nord' | 'synthwave84' | 'chrono-obsidian'

export interface Settings {
  theme: ThemeType
  fontSize: number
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
  app: {
    setIcon: (pngDataUrl: string) => Promise<void>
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
  }
  terminal: {
    create: (workspaceId: string, terminalId: string) => Promise<boolean>
    write: (terminalId: string, data: string) => Promise<boolean>
    resize: (terminalId: string, cols: number, rows: number) => Promise<boolean>
    kill: (terminalId: string) => Promise<boolean>
    onData: (callback: (terminalId: string, data: string) => void) => () => void
    onExit: (callback: (terminalId: string, exitCode: number, signal: number) => void) => () => void
  }
  fs: {
    readdir: (dirPath: string) => Promise<{ name: string; path: string; isDir: boolean }[]>
    readfile: (filePath: string) => Promise<string>
    openPath: (filePath: string) => Promise<boolean>
  }
}

export const TAB_COLORS = [
  '#61afef', '#98c379', '#e5c07b', '#e06c75',
  '#56b6c2', '#c678dd', '#d19a66', '#528bff'
] as const

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
