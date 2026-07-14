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
  removeTerminal: (id: string) => void
  renameTerminal: (id: string, name: string) => void
  reorderTerminals: (draggedId: string, targetId: string) => void
  setDraggedTerminal: (id: string | null) => void
  focusTerminal: (id: string | null) => void

  splitPane: (targetPaneId: string, zone: DropZone) => void
  closePaneById: (paneId: string) => void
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

const defaultSettings: Settings = { theme: 'neon-noir', fontSize: 13 }
const loadSettings = (): Settings => {
  try {
    const s = localStorage.getItem('alpha-workspace-settings')
    if (s) return { ...defaultSettings, ...JSON.parse(s) }
  } catch {}
  return defaultSettings
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspaceId: null,
  terminals: [],
  layouts: {},
  loading: false,
  draggedTerminalId: null,
  focusedTerminalId: null,
  settings: loadSettings(),

  updateSettings: async (newSettings) => {
    try {
      const settings = await window.electronAPI.settings.update(newSettings)
      set({ settings })
    } catch (err) {
      console.error('Failed to update settings', err)
    }
  },

  loadWorkspaces: async () => {
    set({ loading: true })
    try {
      const settings = await window.electronAPI.settings.get()
      set({ settings })
    } catch {}
    try {
      const workspaces = await window.electronAPI.workspace.list()
      set({ workspaces, loading: false })
      if (workspaces.length > 0 && !get().activeWorkspaceId) {
        set({ activeWorkspaceId: workspaces[0].id })
      }
    } catch {
      set({ loading: false })
    }
  },

  addWorkspace: async (name: string, directory?: string) => {
    const workspace = await window.electronAPI.workspace.create(name, directory)
    set((s) => ({
      workspaces: [...s.workspaces, workspace],
      activeWorkspaceId: workspace.id
    }))
    get().addTerminal(workspace.id)
  },

  removeWorkspace: async (id: string) => {
    try {
      for (const t of get().terminals) {
        if (t.workspaceId === id) window.electronAPI.terminal.kill(t.id)
      }
      await window.electronAPI.workspace.delete(id)
      set((s) => {
        const workspaces = s.workspaces.filter((w) => w.id !== id)
        const terminals = s.terminals.filter((t) => t.workspaceId !== id)
        const layouts = { ...s.layouts }
        delete layouts[id]
        return {
          workspaces, terminals, layouts,
          activeWorkspaceId: s.activeWorkspaceId === id ? workspaces[0]?.id ?? null : s.activeWorkspaceId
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

  setActiveWorkspace: (id: string) => set({ activeWorkspaceId: id }),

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

  removeTerminal: (id: string) => {
    try { window.electronAPI.terminal.kill(id) } catch {}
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

  closePaneById: (paneId: string) => {
    const s = get()
    const wsId = s.activeWorkspaceId
    if (!wsId) return
    const root = s.layouts[wsId]
    if (!root) return
    const pane = findPaneById(root, paneId)
    if (!pane || pane.type !== 'pane') return
    try { window.electronAPI.terminal.kill(pane.terminalId) } catch {}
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
