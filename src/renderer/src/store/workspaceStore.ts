import { create } from 'zustand'
import { Workspace, TerminalTab, LayoutNode, DropZone, Settings } from '../types'
import {
  genId, makePane, makeSplit,
  findPaneByTerminal, findPaneById,
  replaceNode, replaceSplitNode, findLastPane,
  removeNode, splitAtPane
} from './layoutUtils'

type Listener = () => void

interface WorkspaceState {
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  terminals: TerminalTab[]
  layouts: Record<string, LayoutNode>
  loading: boolean
  draggedTerminalId: string | null
  focusedTerminalId: string | null
  settings: Settings

  loadWorkspaces: () => Promise<void>
  addWorkspace: (name: string, directory?: string) => Promise<void>
  removeWorkspace: (id: string) => Promise<void>
  renameWorkspace: (id: string, name: string) => Promise<void>
  setActiveWorkspace: (id: string) => void

  updateSettings: (settings: Partial<Settings>) => Promise<void>

  addTerminal: (workspaceId: string) => string
  removeTerminal: (id: string) => Promise<void>
  renameTerminal: (id: string, name: string) => void
  reorderTerminals: (draggedId: string, targetId: string) => void
  setDraggedTerminal: (id: string | null) => void
  focusTerminal: (id: string | null) => void

  splitPane: (targetPaneId: string, zone: DropZone) => void
  closePaneById: (paneId: string) => Promise<void>
  setSplitWeight: (splitId: string, weight: number) => void
}

const listeners = new Set<Listener>()

export function notifyListeners() {
  listeners.forEach(fn => fn())
}

export function subscribeToChanges(fn: Listener) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const SETTINGS_KEY = 'alpha-workspace-settings'
const ACTIVE_WS_KEY = 'alpha-active-workspace'
const defaultSettings: Settings = { theme: 'chrono-obsidian', fontSize: 13 }

function persistSettings(settings: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch {}
}

const loadSettings = (): Settings => {
  try {
    const s = localStorage.getItem(SETTINGS_KEY)
    if (s) return { ...defaultSettings, ...JSON.parse(s) }
  } catch {}
  return defaultSettings
}

function persistActiveWorkspace(id: string | null): void {
  if (id) { try { localStorage.setItem(ACTIVE_WS_KEY, id) } catch {} }
  else { try { localStorage.removeItem(ACTIVE_WS_KEY) } catch {} }
}

function loadActiveWorkspace(): string | null {
  try { return localStorage.getItem(ACTIVE_WS_KEY) } catch { return null }
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: loadActiveWorkspace(),
  terminals: [],
  layouts: {},
  loading: false,
  draggedTerminalId: null,
  focusedTerminalId: null,
  settings: loadSettings(),

  updateSettings: async (newSettings) => {
    try {
      const settings = await window.electronAPI.settings.update(newSettings)
      persistSettings(settings)
      set({ settings })
    } catch (err) {
      const merged = { ...get().settings, ...newSettings } as Settings
      persistSettings(merged)
      set({ settings: merged })
    }
  },

  loadWorkspaces: async () => {
    set({ loading: true })
    try {
      const settings = await window.electronAPI.settings.get()
      persistSettings(settings)
      set({ settings })
    } catch {}
    try {
      const workspaces = await window.electronAPI.workspace.list()
      const savedId = get().activeWorkspaceId
      const validId = savedId && workspaces.some((w) => w.id === savedId) ? savedId : workspaces[0]?.id ?? null
      persistActiveWorkspace(validId)
      set({ workspaces, activeWorkspaceId: validId, loading: false })
    } catch {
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
        return {
          workspaces, terminals, layouts,
          activeWorkspaceId
        }
      })
    } catch {}
  },

  renameWorkspace: async (id: string, name: string) => {
    try {
      await window.electronAPI.workspace.update(id, { name })
      set((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, name } : w))
      }))
    } catch {}
  },

  setActiveWorkspace: (id: string) => {
    persistActiveWorkspace(id)
    set({ activeWorkspaceId: id })
  },

  addTerminal: (workspaceId: string) => {
    const id = genId()
    const count = get().terminals.filter((t) => t.workspaceId === workspaceId).length + 1
    const term: TerminalTab = { id, name: `Terminal ${count}`, workspaceId }
    set((s) => {
      const layouts = { ...s.layouts }
      const existing = layouts[workspaceId]
      if (!existing) {
        layouts[workspaceId] = makePane(id)
      } else {
        const lastId = findLastPane(existing)
        layouts[workspaceId] = replaceNode(existing, lastId, (pane) =>
          makeSplit('h', pane, makePane(id))
        )
      }
      return { terminals: [...s.terminals, term], layouts, focusedTerminalId: id }
    })
    return id
  },

  removeTerminal: async (id: string) => {
    try {
      await window.electronAPI.terminal.kill(id)
    } catch {}

    set((s) => {
      const root = s.activeWorkspaceId ? s.layouts[s.activeWorkspaceId] : null
      const paneId = root ? findPaneByTerminal(root, id) : null
      const layouts = { ...s.layouts }
      if (paneId && s.activeWorkspaceId) {
        const next = removeNode(root, paneId)
        if (next) layouts[s.activeWorkspaceId] = next
        else delete layouts[s.activeWorkspaceId]
      }
      const remaining = s.terminals.filter((t) => t.id !== id && t.workspaceId === s.activeWorkspaceId)
      const focusedTerminalId = s.focusedTerminalId === id
        ? (remaining.length > 0 ? remaining[0].id : null)
        : s.focusedTerminalId
      return { terminals: s.terminals.filter((t) => t.id !== id), layouts, focusedTerminalId }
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
      if (!hasPane) {
        if (!root) {
          return { focusedTerminalId: id, layouts: { ...s.layouts, [wsId]: makePane(id) } }
        }
        const lastId = findLastPane(root)
        return { focusedTerminalId: id, layouts: { ...s.layouts, [wsId]: replaceNode(root, lastId, (pane) => makeSplit('h', pane, makePane(id))) } }
      }
      return { focusedTerminalId: id }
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
    try { await window.electronAPI.terminal.kill(pane.terminalId) } catch {}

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
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const newRoot = replaceSplitNode(root, splitId, (n) => ({
      ...n,
      weights: [weight, 1 - weight]
    }))
    set((s) => ({
      layouts: { ...s.layouts, [wsId]: newRoot }
    }))
  }
}))
