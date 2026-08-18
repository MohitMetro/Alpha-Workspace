import { create } from 'zustand'
import { Workspace, TerminalTab, LayoutNode, DropZone, Settings, ThemeType } from '../types'
import {
  genId, makePane, makeSplit,
  findPaneByTerminal, findPaneById,
  replaceNode, replaceSplitNode, findLargestPane,
  removeNode, splitAtPane, collectPaneIds
} from './layoutUtils'
import { XTERM_THEMES } from '../themes'
import {
  DEFAULT_THEME, DEFAULT_FONT_SIZE, MIN_FONT_SIZE, MAX_FONT_SIZE,
  SPLIT_WEIGHT_MIN, SPLIT_WEIGHT_MAX, DEFAULT_SPLIT_DIR
} from '../constants'
import { disposeTerminal } from '../components/TerminalPane'

let settingsDebounceTimer: ReturnType<typeof setTimeout> | undefined
// Latest settings known to the store — flushed synchronously to disk on
// beforeunload so a quit inside the 200ms IPC debounce window doesn't lose the
// final slider/toggle value (localStorage would otherwise be overwritten by the
// stale on-disk copy at next launch).
let lastSyncedSettings: Settings | null = null

function flushSettingsSync(): void {
  const s = lastSyncedSettings
  if (!s || typeof window === 'undefined') return
  try {
    window.electronAPI.settings.flush(s)
  } catch (err) {
    console.warn('[store] settings flush on quit failed', err)
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', flushSettingsSync)
}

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
  reorderWorkspaces: (draggedId: string, targetId: string, position: 'above' | 'below') => void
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
const defaultSettings: Settings = { theme: DEFAULT_THEME, fontSize: DEFAULT_FONT_SIZE, cursorStyle: 'block', profiles: [], opacity: 100, hideTabBar: false }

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
    if (typeof r.hideTabBar === 'boolean') {
      clean.hideTabBar = r.hideTabBar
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

const persistActiveWorkspace = (id: string | null): void => {
  try {
    if (id) localStorage.setItem(ACTIVE_WS_KEY, id)
    else localStorage.removeItem(ACTIVE_WS_KEY)
  } catch {}
}

const loadActiveWorkspace = (): string | null => {
  try { return localStorage.getItem(ACTIVE_WS_KEY) } catch { return null }
}

const persistWorkspaceOrder = (order: string[]): void => {
  try { localStorage.setItem(WORKSPACE_ORDER_KEY, JSON.stringify(order)) } catch {}
}

const loadWorkspaceOrder = (): string[] => {
  try {
    const s = localStorage.getItem(WORKSPACE_ORDER_KEY)
    return s ? JSON.parse(s) : []
  } catch { return [] }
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

  updateSettings: async (partial: Partial<Settings>) => {
    const merged = { ...get().settings, ...partial }
    lastSyncedSettings = merged
    persistSettings(merged)
    set({ settings: merged })

    if (settingsDebounceTimer) clearTimeout(settingsDebounceTimer)
    settingsDebounceTimer = setTimeout(async () => {
      try {
        const raw = await window.electronAPI.settings.update(merged)
        const settings = sanitizeSettings(raw)
        persistSettings(settings)
        // The IPC echoes back the values we already applied synchronously above,
        // so skip the set when nothing actually changed — otherwise every toggle
        // fired a redundant re-render wave 200ms later, mid-animation.
        if (JSON.stringify(settings) !== JSON.stringify(get().settings)) {
          set({ settings })
        }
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
        .map((t) => {
          disposeTerminal(t.id)
          return window.electronAPI.terminal.kill(t.id).catch(() => {})
        })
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

  reorderWorkspaces: (draggedId: string, targetId: string, position: 'above' | 'below') => {
    set((s) => {
      const workspaces = [...s.workspaces]
      const fromIdx = workspaces.findIndex((w) => w.id === draggedId)
      const toIdx = workspaces.findIndex((w) => w.id === targetId)
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return { workspaces }
      const [moved] = workspaces.splice(fromIdx, 1)
      // After removing the dragged item the target's index may have shifted by
      // one; recompute against the reduced array, then insert above (before) or
      // below (after) the target to match the drop indicator shown to the user.
      const targetIdx = workspaces.findIndex((w) => w.id === targetId)
      const insertAt = position === 'below' ? targetIdx + 1 : targetIdx
      workspaces.splice(insertAt, 0, moved)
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
    const wsTerminals = get().terminals.filter((t) => t.workspaceId === id)
    if (wsTerminals.length === 0) {
      set({ activeWorkspaceId: id })
      get().addTerminal(id)
      return
    }
    set((s) => {
      const lastFocused = s.lastFocusedByWorkspace[id]
      const focusedTerminalId = lastFocused && wsTerminals.some((t) => t.id === lastFocused)
        ? lastFocused
        : wsTerminals[0].id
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
        // Split the pane with the most area so new terminals don't carve
        // progressively smaller slivers out of the last pane (each new tab got
        // 50% of the previous pane's area before).
        const largestId = findLargestPane(existing)
        layouts[workspaceId] = replaceNode(existing, largestId, (pane) =>
          makeSplit(DEFAULT_SPLIT_DIR, pane, makePane(id))
        )
      }
      return {
        terminals: [...s.terminals, term],
        layouts,
        focusedTerminalId: id,
        lastFocusedByWorkspace: { ...s.lastFocusedByWorkspace, [workspaceId]: id }
      }
    })
    return id
  },

  removeTerminal: async (id: string) => {
    try {
      await window.electronAPI.terminal.kill(id)
    } catch (err) {
      console.error('[store] removeTerminal kill failed', err)
    }
    disposeTerminal(id)

    set((s) => {
      const term = s.terminals.find((t) => t.id === id)
      const ownerWsId = term?.workspaceId ?? s.activeWorkspaceId
      const root = ownerWsId ? s.layouts[ownerWsId] : null
      const paneId = root ? findPaneByTerminal(root, id) : null
      const layouts = { ...s.layouts }
      if (paneId && ownerWsId && root) {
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
      const term = s.terminals.find((t) => t.id === draggedId)
      if (!term) return { terminals: s.terminals }
      const wsId = term.workspaceId
      const wsTerminals = s.terminals.filter((t) => t.workspaceId === wsId)
      const fromIdx = wsTerminals.findIndex((t) => t.id === draggedId)
      const toIdx = wsTerminals.findIndex((t) => t.id === targetId)
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return { terminals: s.terminals }

      const newWsTerminals = [...wsTerminals]
      const [moved] = newWsTerminals.splice(fromIdx, 1)
      newWsTerminals.splice(toIdx, 0, moved)

      const otherTerminals = s.terminals.filter((t) => t.workspaceId !== wsId)
      return { terminals: [...otherTerminals, ...newWsTerminals] }
    })
  },

  setDraggedTerminal: (id: string | null) => set({ draggedTerminalId: id }),

  focusTerminal: (id: string | null) => {
    set((s) => {
      if (!id) return { focusedTerminalId: null }
      const term = s.terminals.find((t) => t.id === id)
      if (!term) return { focusedTerminalId: id }
      const wsId = term.workspaceId
      const root = s.layouts[wsId]
      const layouts = { ...s.layouts }
      if (root && root.type === 'pane') {
        layouts[wsId] = makePane(id)
      }
      return {
        focusedTerminalId: id,
        layouts,
        lastFocusedByWorkspace: { ...s.lastFocusedByWorkspace, [wsId]: id }
      }
    })
  },

  splitPane: (targetPaneId: string, zone: DropZone) => {
    const draggedId = get().draggedTerminalId
    if (!draggedId) return

    const draggedTerm = get().terminals.find((t) => t.id === draggedId)
    if (!draggedTerm) return

    set((s) => {
      const activeWsId = s.activeWorkspaceId
      if (!activeWsId) return { draggedTerminalId: null }

      const root = s.layouts[activeWsId]
      if (!root) return { draggedTerminalId: null }

      const targetPane = findPaneById(root, targetPaneId)
      if (!targetPane) return { draggedTerminalId: null }

      const updated = splitAtPane(root, targetPaneId, draggedId, zone)

      const layouts = { ...s.layouts, [activeWsId]: updated }
      return { layouts, draggedTerminalId: null, focusedTerminalId: draggedId }
    })
  },

  closePaneById: async (paneId: string) => {
    const wsId = get().activeWorkspaceId
    if (!wsId) return
    const root = get().layouts[wsId]
    if (!root) return

    const targetPane = findPaneById(root, paneId)
    if (!targetPane || targetPane.type !== 'pane') return
    const termId = targetPane.terminalId

    await get().removeTerminal(termId)
  },

  setSplitWeight: (splitId: string, weight: number) => {
    const wsId = get().activeWorkspaceId
    if (!wsId) return
    const root = get().layouts[wsId]
    if (!root) return

    const clamped = Math.max(SPLIT_WEIGHT_MIN, Math.min(SPLIT_WEIGHT_MAX, weight))
    const updated = replaceSplitNode(root, splitId, (node) => {
      if (node.type === 'split') {
        return { ...node, weights: [clamped, 1 - clamped] }
      }
      return node
    })

    set((s) => ({
      layouts: { ...s.layouts, [wsId]: updated }
    }))
  },

  splitFocusedPane: (dir: 'h' | 'v') => {
    const s = get()
    const activeWsId = s.activeWorkspaceId
    const focusedId = s.focusedTerminalId
    if (!activeWsId) return null

    const root = s.layouts[activeWsId]
    const focusedPaneId = root && focusedId ? findPaneByTerminal(root, focusedId) : null
    const targetPaneId = focusedPaneId || (root ? findLargestPane(root) : null)

    const newTermId = s.addTerminal(activeWsId)

    if (targetPaneId) {
      set((s) => {
        const curRoot = s.layouts[activeWsId]
        if (!curRoot) return {}
        const zone: DropZone = dir === 'h' ? 'right' : 'bottom'
        const updated = splitAtPane(curRoot, targetPaneId, newTermId, zone)
        return {
          layouts: { ...s.layouts, [activeWsId]: updated },
          focusedTerminalId: newTermId
        }
      })
    }
    return newTermId
  },

  focusAdjacentPane: (direction: 'next' | 'prev') => {
    const s = get()
    const activeWsId = s.activeWorkspaceId
    if (!activeWsId) return
    const root = s.layouts[activeWsId]
    if (!root) return

    const paneIds = collectPaneIds(root)
    if (paneIds.length <= 1) return

    const currentFocusedId = s.focusedTerminalId
    const currentPaneId = currentFocusedId ? findPaneByTerminal(root, currentFocusedId) : null
    const currentIdx = currentPaneId ? paneIds.indexOf(currentPaneId) : -1

    let nextIdx: number
    if (direction === 'next') {
      nextIdx = currentIdx === -1 || currentIdx === paneIds.length - 1 ? 0 : currentIdx + 1
    } else {
      nextIdx = currentIdx <= 0 ? paneIds.length - 1 : currentIdx - 1
    }

    const nextPaneId = paneIds[nextIdx]
    const nextPane = findPaneById(root, nextPaneId)
    if (nextPane && nextPane.type === 'pane') {
      get().focusTerminal(nextPane.terminalId)
    }
  },

  setTerminalCwd: (id: string, cwd: string) => {
    set((s) => ({
      terminals: s.terminals.map((t) => (t.id === id ? { ...t, cwd } : t))
    }))
  }
}))
