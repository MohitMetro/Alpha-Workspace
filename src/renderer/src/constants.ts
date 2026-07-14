import { ThemeType } from './types'

export const DEFAULT_THEME: ThemeType = 'chrono-obsidian'

export const DEFAULT_FONT_SIZE = 13
export const MIN_FONT_SIZE = 8
export const MAX_FONT_SIZE = 32

export const DEFAULT_SPLIT_WEIGHT = 0.5
export const SPLIT_WEIGHT_MIN = 0
export const SPLIT_WEIGHT_MAX = 1

export const DEFAULT_SPLIT_DIR: 'h' = 'h'

export const IPC = {
  DIALOG_SELECT_DIRECTORY: 'dialog:selectDirectory',
  APP_SET_ICON: 'app:setIcon',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WORKSPACE_LIST: 'workspace:list',
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_DELETE: 'workspace:delete',
  WORKSPACE_UPDATE: 'workspace:update',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
  TERMINAL_CREATE: 'terminal:create',
  TERMINAL_WRITE: 'terminal:write',
  TERMINAL_RESIZE: 'terminal:resize',
  TERMINAL_KILL: 'terminal:kill',
  TERMINAL_DATA: 'terminal:data',
  TERMINAL_EXIT: 'terminal:exit',
  FS_READDIR: 'fs:readdir',
  FS_READFILE: 'fs:readfile',
  FS_OPEN_PATH: 'fs:openPath',
} as const
