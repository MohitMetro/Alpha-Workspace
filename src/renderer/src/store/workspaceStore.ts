import { create } from 'zustand'
import { Workspace, TerminalTab, LayoutNode, DropZone, Settings, ThemeType } from '../types'
import {
  genId, makePane, makeSplit,
  findPaneByTerminal, findPaneById,
  replaceNode, replaceSplitNode, findLastPane,
  removeNode, splitAtPane, collectPaneIds
} from './layoutUtils'
import { XTERM_THEMES } from '../themes'
import {
  DEFAULT_THEME, DEFAULT_FONT_SIZE, MIN_FONT_SIZE, MAX_FONT_SIZE,
  SPLIT_WEIGHT_MIN, SPLIT_WEIGHT_MAX, DEFAULT_SPLIT_DIR
} from '../constants'

let settingsDebounceTimer: ReturnType<typeof setTimeout> | undefined

interface WorkspaceState {
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  terminals: TerminalTab[]
  layouts: Record<string, LayoutNode>
  loading: boolean
  draggedTerminalId: string | null
  focusedTerminalId: string | null
  lastFocusedByWorkspace: Record<string, string>
  settings: Settings

  loadWorkspaces: () => Promise<void>
  addWorkspace: (name: string, directory?: string) => Promise<void>
  removeWorkspace: (id: string) => Promise<void>
  renameWorkspace: (id: string, name: string) => Promise<void>
  reorderWorkspaces: (draggedId: string, targetId: string) => void
  updateWorkspace: (id: string, updates: Partial<Workspace>) => Promise<void>
  setActiveWorkspace: (id: string) => void

  updateSettings: (settings: Partial<Settings>) => Promise<void>

  addTerminal: (workspaceId: string, profileCommand?: string) => string
  removeTerminal: (id: string) => Promise<void>
  renameTerminal: (id: string, name: string) => void
  reorderTerminals: (draggedId: string, targetId: string) => void
  setDraggedTerminal: (id: string | null) => void
  focusTerminal: (id: string | null) => void

  splitPane: (targetPaneId: string, zone: DropZone) => void
  closePaneById: (paneId: string) => Promise<void>
  setSplitWeight: (splitId: string, weight: number) => void
  splitFocusedPane: (dir: 'h' | 'v') => string | null
  focusAdjacentPane: (direction: 'next' | 'prev') => void
  setTerminalCwd: (id: string, cwd: string) => void
}

const SETTINGS_KEY = 'alpha-workspace-settings'
const ACTIVE_WS_KEY = 'alpha-active-workspace'
const WORKSPACE_ORDER_KEY = 'alpha-workspace-order'
const defaultSettings: Settings = { theme: DEFAULT_THEME, fontSize: DEFAULT_FONT_SIZE, cursorStyle: 'block', profiles: [], opacity: 100 }

function sanitizeSettings(raw: unknown): Settings {
  const clean: Settings = { ...defaultSettings }
  if (raw && typeof raw === 'object') {
    const r = raw as Partial<Settings>
    if (typeof r.theme === 'string' && Object.prototype.hasOwnProperty.call(XTERM_THEMES, r.theme)) {
      clean.theme = r.theme as ThemeType
    }
    const fs = Number(r.fontSize)
    if (Number.isFinite(fs)) {
      clean.fontSize = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, fs))
    }
    if (r.cursorStyle === 'block' || r.cursorStyle === 'underline' || r.cursorStyle === 'bar') {
      clean.cursorStyle = r.cursorStyle
    }
    if (Array.isArray(r.profiles)) {
      clean.profiles = r.profiles.filter(
        (p): p is Settings['profiles'][number] =>
          typeof p === 'object' && p !== null && typeof p.name === 'string' && typeof p.command === 'string'
      )
    }
    const op = Number(r.opacity)
    if (Number.isFinite(op)) {
      clean.opacity = Math.min(100, Math.max(50, op))
    }
  }
  return clean
}

function persistSettings(settings: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch (err) {
    console.warn('[store] failed to persist settings', err)
  }
}

const loadSettings = (): Settings => {
  try {
    const s = localStorage.getItem(SETTINGS_KEY)
    if (s) return sanitizeSettings(JSON.parse(s))
  } catch (err) {
    console.warn('[store] failed to load settings, using defaults', err)
  }
  return { ...defaultSettings }
}

function persistActiveWorkspace(id: string | null): void {
  if (id) { try { localStorage.setItem(ACTIVE_WS_KEY, id) } catch (err) {
    console.warn('[store] failed to persist active workspace', err)
  } }
  else { try { localStorage.removeItem(ACTIVE_WS_KEY) } catch (err) {
    console.warn('[store] failed to clear active workspace', err)
  } }
}

function loadWorkspaceOrder(): string[] {
  try {
    const raw = localStorage.getItem(WORKSPACE_ORDER_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  return []
}

function persistWorkspaceOrder(ids: string[]): void {
  try { localStorage.setItem(WORKSPACE_ORDER_KEY, JSON.stringify(ids)) } catch (err) {
    console.warn('[store] failed to persist workspace order', err)
  }
}

function loadActiveWorkspace(): string | null {
  try { return localStorage.getItem(ACTIVE_WS_KEY) } catch (err) {
    console.warn('[store] failed to load active workspace', err)
    return null
  }
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: loadActiveWorkspace(),
  terminals: [],
  layouts: {},
  loading: false,
  draggedTerminalId: null,
  focusedTerminalId: null,
  lastFocusedByWorkspace: {},
  settings: loadSettings(),

  updateSettings: async (newSettings) => {
    const merged = sanitizeSettings({ ...get().settings, ...newSettings })
    persistSettings(merged)
    set({ settings: merged })
    if (settingsDebounceTimer) clearTimeout(settingsDebounceTimer)
    settingsDebounceTimer = setTimeout(async () => {
      try {
        const raw = await window.electronAPI.settings.update(merged)
        const settings = sanitizeSettings(raw)
        persistSettings(settings)
        set({ settings })
      } catch (err) {
        console.error('[store] updateSettings IPC failed', err)
      }
    }, 200)
  },

  loadWorkspaces: async () => {
    set({ loading: true })
    try {
      const raw = await window.electronAPI.settings.get()
      const settings = sanitizeSettings(raw)
      persistSettings(settings)
      set({ settings })
    } catch (err) {
      console.error('[store] loadWorkspaces settings load failed', err)
    }
    try {
      let workspaces = await window.electronAPI.workspace.list()
      if (workspaces.length === 0) {
        const homeDir = await window.electronAPI.app.getHomeDir()
        const ws = await window.electronAPI.workspace.create('Home', homeDir)
        workspaces = [ws]
      }
      const order = loadWorkspaceOrder()
      if (order.length > 0) {
        const orderMap = new Map(order.map((id, i) => [id, i]))
        workspaces.sort((a, b) => {
          const ai = orderMap.get(a.id)
          const bi = orderMap.get(b.id)
          if (ai !== undefined && bi !== undefined) return ai - bi
          if (ai !== undefined) return -1
          if (bi !== undefined) return 1
          return 0
        })
      }
      const savedId = get().activeWorkspaceId
      const validId = savedId && workspaces.some((w) => w.id === savedId) ? savedId : workspaces[0]?.id ?? null
      persistActiveWorkspace(validId)
      set({ workspaces, activeWorkspaceId: validId, loading: false })
    } catch (err) {
      console.error('[store] loadWorkspaces workspace list failed', err)
      set({ loading: false })
    }
  },

  addWorkspace: async (name: string, directory?: string) => {
    const workspace = await window.electronAPI.workspace.create(name, directory)
    persistActiveWorkspace(workspace.id)
    set((s) => ({
      workspaces: [...s.workspaces, workspace],
      activeWorkspaceId: workspace.id
    }))
    get().addTerminal(workspace.id)
  },

  removeWorkspace: async (id: string) => {
    try {
      const kills = get().terminals
        .filter((t) => t.workspaceId === id)
        .map((t) => window.electronAPI.terminal.kill(t.id).catch(() => {}))
      await Promise.all(kills)
      await window.electronAPI.workspace.delete(id)
      set((s) => {
        const workspaces = s.workspaces.filter((w) => w.id !== id)
        const terminals = s.terminals.filter((t) => t.workspaceId !== id)
        const layouts = { ...s.layouts }
        delete layouts[id]
        const activeWorkspaceId = s.activeWorkspaceId === id ? workspaces[0]?.id ?? null : s.activeWorkspaceId
        persistActiveWorkspace(activeWorkspaceId)
        const remainingIds = new Set(terminals.map((t) => t.id))
        const focusedTerminalId = s.focusedTerminalId && !remainingIds.has(s.focusedTerminalId) ? null : s.focusedTerminalId
        const draggedTerminalId = s.draggedTerminalId && !remainingIds.has(s.draggedTerminalId) ? null : s.draggedTerminalId
        return {
          workspaces, terminals, layouts,
          activeWorkspaceId, focusedTerminalId, draggedTerminalId
        }
      })
    } catch (err) {
      console.error('[store] removeWorkspace failed', err)
    }
  },

  renameWorkspace: async (id: string, name: string) => {
    try {
      await window.electronAPI.workspace.update(id, { name })
      set((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, name } : w))
      }))
    } catch (err) {
      console.error('[store] renameWorkspace failed', err)
    }
  },

  reorderWorkspaces: (draggedId: string, targetId: string) => {
    set((s) => {
      const workspaces = [...s.workspaces]
      const fromIdx = workspaces.findIndex((w) => w.id === draggedId)
      const toIdx = workspaces.findIndex((w) => w.id === targetId)
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return { workspaces }
      const [moved] = workspaces.splice(fromIdx, 1)
      const adjustedTo = fromIdx < toIdx ? toIdx - 1 : toIdx
      workspaces.splice(adjustedTo, 0, moved)
      persistWorkspaceOrder(workspaces.map((w) => w.id))
      return { workspaces }
    })
  },

  updateWorkspace: async (id: string, updates: Partial<Workspace>) => {
    try {
      await window.electronAPI.workspace.update(id, updates)
      set((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, ...updates } : w))
      }))
    } catch (err) {
      console.error('[store] updateWorkspace failed', err)
    }
  },

  setActiveWorkspace: (id: string) => {
    persistActiveWorkspace(id)
    set((s) => {
      // When switching workspaces, restore the terminal that was last focused
      // in this workspace. Without this, focusedTerminalId can point at a
      // terminal from the previous workspace (or be null), so every pane in
      // the new workspace renders hidden and the terminal never fits/focuses
      // — showing a black screen until the user clicks a pane.
      const wsTerminals = s.terminals.filter((t) => t.workspaceId === id)
      const lastFocused = s.lastFocusedByWorkspace[id]
      const focusedTerminalId = lastFocused && wsTerminals.some((t) => t.id === lastFocused)
        ? lastFocused
        : (wsTerminals.length > 0 ? wsTerminals[0].id : null)
      return { activeWorkspaceId: id, focusedTerminalId }
    })
  },

  addTerminal: (workspaceId: string, profileCommand?: string) => {
    const id = genId()
    const wsTerminals = get().terminals.filter((t) => t.workspaceId === workspaceId)
    const profileName = profileCommand ? profileCommand.split('/').pop() || profileCommand : ''
    const prefix = profileName ? `${profileName} ` : 'Terminal '
    let nextNum = 1
    const usedNums = new Set<number>()
    for (const t of wsTerminals) {
      const match = t.name.match(new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`))
      if (match) usedNums.add(parseInt(match[1], 10))
    }
    while (usedNums.has(nextNum)) nextNum++
    const term: TerminalTab = { id, name: `${prefix}${nextNum}`, workspaceId }
    set((s) => {
      const layouts = { ...s.layouts }
      const existing = layouts[workspaceId]
      if (!existing) {
        layouts[workspaceId] = makePane(id)
      } else {
        const lastId = findLastPane(existing)
        layouts[workspaceId] = replaceNode(existing, lastId, (pane) =>
          makeSplit(DEFAULT_SPLIT_DIR, pane, makePane(id))
        )
      }
      return { terminals: [...s.terminals, term], layouts, focusedTerminalId: id }
    })
    return id
  },

  removeTerminal: async (id: string) => {
    try {
      await window.electronAPI.terminal.kill(id)
    } catch (err) {
      console.error('[store] removeTerminal kill failed', err)
    }

    set((s) => {
      const term = s.terminals.find((t) => t.id === id)
      const ownerWsId = term?.workspaceId ?? s.activeWorkspaceId
      const root = ownerWsId ? s.layouts[ownerWsId] : null
      const paneId = root ? findPaneByTerminal(root, id) : null
      const layouts = { ...s.layouts }
      if (paneId && ownerWsId) {
        const next = removeNode(root, paneId)
        if (next) layouts[ownerWsId] = next
        else delete layouts[ownerWsId]
      }
      const remaining = s.terminals.filter((t) => t.id !== id && t.workspaceId === ownerWsId)
      const focusedTerminalId = s.focusedTerminalId === id
        ? (remaining.length > 0 ? remaining[0].id : null)
        : s.focusedTerminalId
      const draggedTerminalId = s.draggedTerminalId === id ? null : s.draggedTerminalId
      return { terminals: s.terminals.filter((t) => t.id !== id), layouts, focusedTerminalId, draggedTerminalId }
    })
  },

  renameTerminal: (id: string, name: string) => {
    set((s) => ({
      terminals: s.terminals.map((t) => (t.id === id ? { ...t, name } : t))
    }))
  },

  reorderTerminals: (draggedId: string, targetId: string) => {
    set((s) => {
      const terminals = [...s.terminals]
      const fromIdx = terminals.findIndex((t) => t.id === draggedId)
      const toIdx = terminals.findIndex((t) => t.id === targetId)
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return { terminals }
      const [moved] = terminals.splice(fromIdx, 1)
      terminals.splice(toIdx, 0, moved)
      return { terminals }
    })
  },

  setDraggedTerminal: (id: string | null) => set({ draggedTerminalId: id }),

  focusTerminal: (id: string | null) => {
    set((s) => {
      const wsId = s.activeWorkspaceId
      if (!wsId || !id) return { focusedTerminalId: id }
      const root = s.layouts[wsId]
      const hasPane = root ? findPaneByTerminal(root, id) !== null : false
      const lastFocusedByWorkspace = { ...s.lastFocusedByWorkspace, [wsId]: id }
      if (!hasPane) {
        if (!root) {
          return { focusedTerminalId: id, layouts: { ...s.layouts, [wsId]: makePane(id) }, lastFocusedByWorkspace }
        }
        const lastId = findLastPane(root)
        return { focusedTerminalId: id, layouts: { ...s.layouts, [wsId]: replaceNode(root, lastId, (pane) => makeSplit(DEFAULT_SPLIT_DIR, pane, makePane(id))) }, lastFocusedByWorkspace }
      }
      return { focusedTerminalId: id, lastFocusedByWorkspace }
    })
  },

  splitPane: (targetPaneId: string, zone: DropZone) => {
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const draggedTid = s.draggedTerminalId
    if (!draggedTid) return
    if (!findPaneById(root, targetPaneId)) return

    if (findPaneByTerminal(root, draggedTid) === targetPaneId) {
      set({ draggedTerminalId: null })
      return
    }

    const { root: newRoot, oldPaneId } = splitAtPane(root, targetPaneId, draggedTid, zone)

    set((s) => {
      const hasTerminal = s.terminals.some((t) => t.id === draggedTid)
      const termName = hasTerminal
        ? s.terminals.find((t) => t.id === draggedTid)!.name
        : `Terminal ${s.terminals.filter((t) => t.workspaceId === wsId).length + 1}`
      return {
        layouts: { ...s.layouts, [wsId]: newRoot },
        terminals: hasTerminal ? s.terminals : [...s.terminals, { id: draggedTid, name: termName, workspaceId: wsId }],
        draggedTerminalId: null,
        focusedTerminalId: draggedTid
      }
    })
  },

  closePaneById: async (paneId: string) => {
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const pane = findPaneById(root, paneId)
    if (!pane || pane.type !== 'pane') return
    try { await window.electronAPI.terminal.kill(pane.terminalId) } catch (err) {
      console.error('[store] closePaneById kill failed', err)
    }

    const next = removeNode(root, paneId)
    set((s) => {
      const layouts = { ...s.layouts }
      if (next) layouts[wsId] = next
      else delete layouts[wsId]
      const remaining = s.terminals.filter((t) => t.id !== pane.terminalId && t.workspaceId === wsId)
      const focusedTerminalId = s.focusedTerminalId === pane.terminalId
        ? (remaining.length > 0 ? remaining[0].id : null)
        : s.focusedTerminalId
      return { layouts, terminals: s.terminals.filter((t) => t.id !== pane.terminalId), focusedTerminalId }
    })
  },

  setSplitWeight: (splitId: string, weight: number) => {
    if (!Number.isFinite(weight)) return
    const clamped = Math.min(SPLIT_WEIGHT_MAX, Math.max(SPLIT_WEIGHT_MIN, weight))
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const newRoot = replaceSplitNode(root, splitId, (n) => ({
      ...n,
      weights: [clamped, 1 - clamped]
    }))
    set((s) => ({
      layouts: { ...s.layouts, [wsId]: newRoot }
    }))
  },

  splitFocusedPane: (dir: 'h' | 'v') => {
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return null
    const root = s.layouts[wsId]
    if (!root) return null
    const focusedId = s.focusedTerminalId
    if (!focusedId) return null
    const paneId = findPaneByTerminal(root, focusedId)
    if (!paneId) return null

    const newTerminalId = genId()
    const count = s.terminals.filter((t) => t.workspaceId === wsId).length + 1
    const term: TerminalTab = { id: newTerminalId, name: `Terminal ${count}`, workspaceId: wsId }

    const newRoot = replaceNode(root, paneId, (pane) =>
      makeSplit(dir, pane, makePane(newTerminalId))
    )

    set((s) => ({
      terminals: [...s.terminals, term],
      layouts: { ...s.layouts, [wsId]: newRoot },
      focusedTerminalId: newTerminalId
    }))
    return newTerminalId
  },

  focusAdjacentPane: (direction: 'next' | 'prev') => {
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const paneIds = collectPaneIds(root)
    if (paneIds.length === 0) return

    const focusedId = s.focusedTerminalId
    if (!focusedId) {
      const firstPane = findPaneById(root, paneIds[0])
      if (firstPane && firstPane.type === 'pane') set({ focusedTerminalId: firstPane.terminalId })
      return
    }

    const currentPaneId = findPaneByTerminal(root, focusedId)
    if (!currentPaneId) return
    const idx = paneIds.indexOf(currentPaneId)
    if (idx === -1) return

    const nextIdx = direction === 'next'
      ? (idx + 1) % paneIds.length
      : (idx - 1 + paneIds.length) % paneIds.length

    const nextPane = findPaneById(root, paneIds[nextIdx])
    if (nextPane && nextPane.type === 'pane') {
      set({ focusedTerminalId: nextPane.terminalId })
    }
  },

  setTerminalCwd: (id: string, cwd: string) => {
    set((s) => ({
      terminals: s.terminals.map((t) => (t.id === id ? { ...t, cwd } : t))
    }))
  }
}))
