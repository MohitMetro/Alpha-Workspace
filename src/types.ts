export type ShellType = 'powershell' | 'pwsh' | 'cmd' | 'bash' | 'zsh' | 'fish' | 'wsl' | 'git-bash'

export interface ShellProfile {
  id: string
  label: string
  type: ShellType
  executable: string
  args?: string
  icon?: string
}

export type TerminalStatus = 'running' | 'idle' | 'exited' | 'error'

export interface TerminalSession {
  id: string
  workspaceId: string
  title: string
  shell: ShellType
  cwd: string
  status: TerminalStatus
  exitCode?: number
  createdAt: number
  color?: string
}

export type LayoutNode =
  | { type: 'leaf'; terminalId: string }
  | { type: 'split'; direction: 'horizontal' | 'vertical'; ratio: number; first: LayoutNode; second: LayoutNode }

export interface Workspace {
  id: string
  name: string
  path: string
  layout: LayoutNode | null
  createdAt: number
  lastOpenedAt: number
  pinned?: boolean
  icon?: string
  gitBranch?: string
  gitDirty?: boolean
}

export type AppTheme = 'midnight' | 'carbon' | 'graphite' | 'dracula' | 'tokyo' | 'nord' | 'githubDark' | 'light'
export type Density = 'compact' | 'comfortable' | 'spacious'
export type CursorStyle = 'block' | 'underline' | 'bar'
export type UiFont = 'System' | 'Inter' | 'Geist'
export type TerminalFont = 'SF Mono' | 'Geist Mono' | 'Cascadia Code' | 'JetBrains Mono' | 'IBM Plex Mono'

export interface AppSettings {
  theme: AppTheme
  accent: string
  density: Density
  uiFont: UiFont
  terminalFont: TerminalFont
  terminalFontSize: number
  terminalLineHeight: number
  terminalLetterSpacing: number
  cursorStyle: CursorStyle
  cursorBlink: boolean
  terminalPadding: number
  scrollback: number
  opacity: number
  copyOnSelect: boolean
  confirmClose: boolean
  restoreLayout: boolean
  defaultShell: ShellType
  shellProfiles: ShellProfile[]
  showGitStatus: boolean
}

export interface LayoutPreset {
  id: string
  label: string
  build: (terminalIds: string[]) => LayoutNode | null
}
