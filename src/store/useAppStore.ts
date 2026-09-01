import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Workspace, TerminalSession, LayoutNode, AppSettings, ShellType } from '../types'
import { uid, toDisplayName } from '../utils/id'
import { collectTerminalIds, removeTerminal, insertSplit, moveTerminal } from '../utils/layout'

const defaultSettings: AppSettings = {
  theme: 'midnight',
  accent: '#7C5CFC',
  density: 'comfortable',
  uiFont: 'System',
  terminalFont: 'SF Mono',
  terminalFontSize: 13,
  terminalLineHeight: 1.55,
  terminalLetterSpacing: 0,
  cursorStyle: 'block',
  cursorBlink: true,
  terminalPadding: 14,
  scrollback: 5000,
  opacity: 1,
  copyOnSelect: true,
  confirmClose: false,
  restoreLayout: true,
  defaultShell: 'powershell',
  shellProfiles: [
    { id: 'pwsh', label: 'PowerShell 7', type: 'pwsh', executable: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe' },
    { id: 'ps', label: 'Windows PowerShell', type: 'powershell', executable: 'powershell.exe' },
    { id: 'cmd', label: 'Command Prompt', type: 'cmd', executable: 'cmd.exe' },
    { id: 'bash', label: 'Git Bash', type: 'bash', executable: 'C:\\Program Files\\Git\\bin\\bash.exe' },
    { id: 'wsl', label: 'WSL Ubuntu', type: 'wsl', executable: 'wsl.exe', args: '-d Ubuntu' },
  ],
  showGitStatus: true,
}

const defaultWorkspaces: Workspace[] = [
  { id: 'w1', name: 'My React App', path: 'C:\\Projects\\my-react-app', layout: null, createdAt: Date.now()-100000, lastOpenedAt: Date.now()-1000, pinned: true, gitBranch: 'main', gitDirty: true },
  { id: 'w2', name: 'Backend API', path: 'C:\\Projects\\backend-api', layout: null, createdAt: Date.now()-200000, lastOpenedAt: Date.now()-2000, pinned: true, gitBranch: 'develop' },
  { id: 'w3', name: 'AI Experiments', path: 'C:\\Projects\\ai-experiments', layout: null, createdAt: Date.now()-300000, lastOpenedAt: Date.now()-5000, gitBranch: 'feature/terminal-docking' },
]

interface AppState {
  workspaces: Workspace[]
  activeWorkspaceId: string | null
  terminals: Record<string, TerminalSession>
  settings: AppSettings
  sidebarCollapsed: boolean
  sidebarWidth: number
  focusedTerminalId: string | null
  maximizedTerminalId: string | null
  commandPaletteOpen: boolean
  settingsOpen: boolean
  searchQuery: string

  // actions
  createWorkspace: (path: string, name?: string) => string
  renameWorkspace: (id: string, name: string) => void
  deleteWorkspace: (id: string) => void
  duplicateWorkspace: (id: string) => void
  togglePin: (id: string) => void
  reorderWorkspaces: (from: number, to: number) => void
  setActiveWorkspace: (id: string | null) => void
  updateWorkspacePath: (id: string, path: string) => void

  createTerminal: (workspaceId: string, opts?: Partial<TerminalSession>) => string
  closeTerminal: (terminalId: string) => void
  duplicateTerminal: (terminalId: string) => void
  renameTerminal: (id: string, title: string) => void
  setTerminalStatus: (id: string, status: TerminalSession['status']) => void
  splitTerminal: (terminalId: string, direction: 'horizontal'|'vertical') => void
  moveTerminal: (draggedId: string, targetId: string, pos: 'left'|'right'|'top'|'bottom'|'center') => void
  updateLayout: (workspaceId: string, layout: LayoutNode | null) => void
  setLayoutRatio: (workspaceId: string, path: number[], ratio: number) => void
  applyPreset: (workspaceId: string, preset: 'single'|'cols'|'rows'|'grid'|'main-side') => void

  setFocusedTerminal: (id: string | null) => void
  toggleMaximize: (id: string | null) => void
  setSidebarCollapsed: (v: boolean) => void
  setSidebarWidth: (w: number) => void
  setCommandPalette: (o:boolean)=>void
  setSettingsOpen: (o:boolean)=>void
  updateSettings: (patch: Partial<AppSettings>)=>void
}

function buildPreset(termIds: string[], kind: string): LayoutNode | null {
  if (termIds.length===0) return null
  if (kind==='single' || termIds.length===1) return { type:'leaf', terminalId: termIds[0] }
  if (kind==='cols') {
    if (termIds.length===2) return { type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[0]}, second:{type:'leaf', terminalId:termIds[1]} }
    // For n cols, create balanced splits: use ratio i/(i+1) so each gets 1/n
    let node: LayoutNode = { type:'leaf', terminalId: termIds[0] }
    for(let i=1;i<termIds.length;i++) node = { type:'split', direction:'horizontal', ratio: i/(i+1), first: node, second: {type:'leaf', terminalId: termIds[i]}}
    return node
  }
  if (kind==='rows') {
    if (termIds.length===2) return { type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:termIds[0]}, second:{type:'leaf', terminalId:termIds[1]} }
    let node: LayoutNode = { type:'leaf', terminalId: termIds[0] }
    for(let i=1;i<termIds.length;i++) node = { type:'split', direction:'vertical', ratio: i/(i+1), first: node, second: {type:'leaf', terminalId: termIds[i]}}
    return node
  }
  if (kind==='grid') {
    if (termIds.length===2) return { type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[0]}, second:{type:'leaf', terminalId:termIds[1]} }
    if (termIds.length===3) return { type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[0]}, second:{ type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:termIds[1]}, second:{type:'leaf', terminalId:termIds[2]}}}
    if (termIds.length>=4) return { type:'split', direction:'vertical', ratio:0.5,
        first:{ type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[0]}, second:{type:'leaf', terminalId:termIds[1]}},
        second:{ type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[2]}, second:{type:'leaf', terminalId:termIds[3]}}}
  }
  if (kind==='main-side') {
    if (termIds.length===2) return { type:'split', direction:'horizontal', ratio:0.65, first:{type:'leaf', terminalId:termIds[0]}, second:{type:'leaf', terminalId:termIds[1]} }
    if (termIds.length===3) return { type:'split', direction:'horizontal', ratio:0.6, first:{type:'leaf', terminalId:termIds[0]}, second:{ type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:termIds[1]}, second:{type:'leaf', terminalId:termIds[2]}}}
    if (termIds.length>=4) return { type:'split', direction:'horizontal', ratio:0.6, first:{type:'leaf', terminalId:termIds[0]}, second:{ type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:termIds[1]}, second:{type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:termIds[2]}, second:{type:'leaf', terminalId:termIds[3]}}}}
  }
  return { type:'leaf', terminalId: termIds[0] }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      workspaces: defaultWorkspaces,
      activeWorkspaceId: 'w1',
      terminals: (() => {
        // seed terminals per workspace
        const t: Record<string, TerminalSession> = {}
        const mk = (ws:string, title:string, shell:ShellType, cwd:string)=>{
          const id=uid()
          t[id]={ id, workspaceId:ws, title, shell, cwd, status:'idle', createdAt:Date.now() }
          return id
        }
        const w1a=mk('w1','dev server','powershell','C:\\Projects\\my-react-app')
        const w1b=mk('w1','git','bash','C:\\Projects\\my-react-app')
        const w2a=mk('w2','api','powershell','C:\\Projects\\backend-api')
        const w2b=mk('w2','docker','bash','C:\\Projects\\backend-api')
        const w2c=mk('w2','worker','pwsh','C:\\Projects\\backend-api')
        const w3a=mk('w3','notebook','bash','C:\\Projects\\ai-experiments')
        // assign layouts
        // we will set after store creation? Do it lazily via update
        // Store layouts via workspaces mutation after init - handled below via side effect
        // But we need to set layouts now:
        // We'll return t then mutate workspaces layout in initial state via direct assignment
        return t
      })(),
      settings: defaultSettings,
      sidebarCollapsed: false,
      sidebarWidth: 264,
      focusedTerminalId: null,
      maximizedTerminalId: null,
      commandPaletteOpen: false,
      settingsOpen: false,
      searchQuery: '',

      createWorkspace: (path, name) => {
        const id = uid()
        const wsName = name || toDisplayName(path)
        const ws: Workspace = { id, name: wsName, path, layout: null, createdAt: Date.now(), lastOpenedAt: Date.now() }
        set(s=>({ workspaces: [...s.workspaces, ws], activeWorkspaceId: id }))
        return id
      },
      renameWorkspace: (id, name) => set(s=>({ workspaces: s.workspaces.map(w=> w.id===id ? {...w, name} : w)})),
      deleteWorkspace: (id) => set(s=>{
        const remaining = s.workspaces.filter(w=>w.id!==id)
        // clean terminals
        const terminals = {...s.terminals}
        Object.keys(terminals).forEach(tid=> { if(terminals[tid].workspaceId===id) delete terminals[tid]})
        return { workspaces: remaining, activeWorkspaceId: s.activeWorkspaceId===id ? (remaining[0]?.id ?? null) : s.activeWorkspaceId, terminals }
      }),
      duplicateWorkspace: (id) => set(s=>{
        const ws = s.workspaces.find(w=>w.id===id)
        if(!ws) return {}
        const nid = uid()
        const copy: Workspace = { ...ws, id: nid, name: ws.name + ' Copy', createdAt: Date.now(), lastOpenedAt: Date.now() }
        // duplicate terminals?
        const terminals = {...s.terminals}
        const oldIds = ws.layout ? collectTerminalIds(ws.layout) : Object.values(terminals).filter(t=>t.workspaceId===id).map(t=>t.id)
        const newIds: string[] = []
        oldIds.forEach(oid=>{
          const t = terminals[oid]
          if(t){
            const nid2 = uid()
            terminals[nid2] = { ...t, id: nid2, workspaceId: nid }
            newIds.push(nid2)
          }
        })
        // rebuild layout with new ids
        let newLayout: LayoutNode | null = null
        if(ws.layout && newIds.length){
          // naive mapping - build new layout with same shape but new ids
          let idx=0
          const mapNode = (n: LayoutNode): LayoutNode => n.type==='leaf' ? { type:'leaf', terminalId: newIds[idx++] ?? uid() } : { ...n, first: mapNode(n.first), second: mapNode(n.second) }
          newLayout = ws.layout ? mapNode(ws.layout) : buildPreset(newIds, 'cols')
        } else if(newIds.length){
          newLayout = buildPreset(newIds, 'cols')
        }
        copy.layout = newLayout
        return { workspaces: [...s.workspaces, copy], terminals }
      }),
      togglePin: (id) => set(s=>({ workspaces: s.workspaces.map(w=> w.id===id ? {...w, pinned: !w.pinned} : w)})),
      reorderWorkspaces: (from,to) => set(s=>{
        const arr=[...s.workspaces]
        const [moved]=arr.splice(from,1)
        arr.splice(to,0,moved)
        return { workspaces: arr }
      }),
      setActiveWorkspace: (id) => set(s=>{
        if(!id) return { activeWorkspaceId: null }
        return { workspaces: s.workspaces.map(w=> w.id===id ? {...w, lastOpenedAt: Date.now()}: w), activeWorkspaceId: id }
      }),
      updateWorkspacePath: (id, path) => set(s=>({ workspaces: s.workspaces.map(w=> w.id===id ? {...w, path} : w)})),

      createTerminal: (workspaceId, opts) => {
        const id=uid()
        const ws = get().workspaces.find(w=>w.id===workspaceId)
        const count = Object.values(get().terminals).filter(t=>t.workspaceId===workspaceId).length
        const term: TerminalSession = {
          id, workspaceId, title: opts?.title ?? `Terminal ${count+1}`,
          shell: opts?.shell ?? get().settings.defaultShell,
          cwd: opts?.cwd ?? ws?.path ?? 'C:\\Projects\\my-react-app',
          status: 'idle',
          createdAt: Date.now()
        }
        const wsLayout = ws?.layout ?? null
        // default insert after focused terminal
        const focused = get().focusedTerminalId
        let newLayout: LayoutNode | null
        if (!wsLayout) newLayout = { type:'leaf', terminalId: id }
        else {
          const target = focused && wsLayout && collectTerminalIds(wsLayout).includes(focused) ? focused : collectTerminalIds(wsLayout)[0]
          newLayout = insertSplit(wsLayout, target, id, 'horizontal')
        }
        set(s=>({
          terminals: {...s.terminals, [id]: term},
          workspaces: s.workspaces.map(w=> w.id===workspaceId ? {...w, layout: newLayout}: w),
          focusedTerminalId: id,
          maximizedTerminalId: null
        }))
        return id
      },
      closeTerminal: (terminalId) => set(s=>{
        const term = s.terminals[terminalId]
        if(!term) return {}
        const terminals = {...s.terminals}
        delete terminals[terminalId]
        const wsId = term.workspaceId
        const ws = s.workspaces.find(w=>w.id===wsId)
        if(!ws) return { terminals }
        let layout = removeTerminal(ws.layout, terminalId)
        // if no terminals left, layout null
        const remainingIds = collectTerminalIds(layout)
        if(remainingIds.length===0) layout = null
        const nextFocus = remainingIds[0] ?? null
        return {
          terminals,
          workspaces: s.workspaces.map(w=> w.id===wsId ? {...w, layout} : w),
          focusedTerminalId: s.focusedTerminalId===terminalId ? nextFocus : s.focusedTerminalId,
          maximizedTerminalId: s.maximizedTerminalId===terminalId ? null : s.maximizedTerminalId
        }
      }),
      duplicateTerminal: (terminalId) => {
        const term = get().terminals[terminalId]
        if(!term) return
        const nid = uid()
        const newTerm: TerminalSession = { ...term, id: nid, title: term.title + ' copy', createdAt: Date.now() }
        const ws = get().workspaces.find(w=>w.id===term.workspaceId)
        if(!ws) return
        const newLayout = insertSplit(ws.layout, terminalId, nid, 'horizontal')
        set(s=>({
          terminals: {...s.terminals, [nid]: newTerm},
          workspaces: s.workspaces.map(w=> w.id===term.workspaceId ? {...w, layout: newLayout}: w),
          focusedTerminalId: nid
        }))
      },
      renameTerminal: (id, title) => set(s=>({ terminals: {...s.terminals, [id]: {...s.terminals[id], title }}})),
      setTerminalStatus: (id, status) => set(s=>({ terminals: {...s.terminals, [id]: {...s.terminals[id], status }}})),
      splitTerminal: (terminalId, direction) => {
        const term = get().terminals[terminalId]
        if(!term) return
        const nid = uid()
        const newTerm: TerminalSession = { ...term, id: nid, title: `Terminal ${Object.values(get().terminals).filter(t=>t.workspaceId===term.workspaceId).length+1}`, createdAt: Date.now(), status:'idle' }
        const ws = get().workspaces.find(w=>w.id===term.workspaceId)
        if(!ws) return
        const newLayout = insertSplit(ws.layout, terminalId, nid, direction)
        set(s=>({
          terminals: {...s.terminals, [nid]: newTerm},
          workspaces: s.workspaces.map(w=> w.id===term.workspaceId ? {...w, layout: newLayout}: w),
          focusedTerminalId: nid
        }))
      },
      moveTerminal: (draggedId, targetId, pos) => set(s=>{
        const term = s.terminals[draggedId]
        const target = s.terminals[targetId]
        if(!term || !target || term.workspaceId!==target.workspaceId) return {}
        const ws = s.workspaces.find(w=>w.id===term.workspaceId)
        if(!ws || !ws.layout) return {}
        const newLayout = moveTerminal(ws.layout, draggedId, targetId, pos) ?? ws.layout
        return { workspaces: s.workspaces.map(w=> w.id===term.workspaceId ? {...w, layout: newLayout}: w)}
      }),
      updateLayout: (workspaceId, layout) => set(s=>({ workspaces: s.workspaces.map(w=> w.id===workspaceId ? {...w, layout}: w)})),
      setLayoutRatio: (workspaceId, path, ratio) => set(s=>{
        const ws = s.workspaces.find(w=>w.id===workspaceId)
        if(!ws || !ws.layout) return {}
        // Traverse to apply ratio at path using our utility that accepts path array
        // Our utility updateRatio expects path from root: but we simplify by using recursive update with ratio
        // We'll implement inline
        const update = (node: LayoutNode, p:number[], r:number): LayoutNode => {
            if(p.length===0 && node.type==='split') return {...node, ratio: r}
            if(node.type==='leaf') return node
            const [h,...rest]=p
            if(h===0) return {...node, first: update(node.first, rest, r)}
            return {...node, second: update(node.second, rest, r)}
          }
        const newLayout = update(ws.layout, path, Math.max(0.15, Math.min(0.85, ratio)))
        return { workspaces: s.workspaces.map(w=> w.id===workspaceId ? {...w, layout: newLayout}: w)}
      }),
      applyPreset: (workspaceId, preset) => set(s=>{
        const ws = s.workspaces.find(w=>w.id===workspaceId)
        if(!ws) return {}
        const ids = Object.values(s.terminals).filter(t=>t.workspaceId===workspaceId).map(t=>t.id)
        let allIds = [...ids]
        let need = 0
        if (preset==='grid') need = Math.max(0, 4-allIds.length)
        else if (preset==='main-side') need = Math.max(0, 3-allIds.length)
        else if (preset==='cols' || preset==='rows') need = Math.max(0, 2-allIds.length)
        else if (preset==='single') need = allIds.length===0 ? 1 : 0
        const terminals = {...s.terminals}
        for(let i=0;i<need;i++){
          const nid=uid()
          terminals[nid]={ id:nid, workspaceId, title:`Terminal ${allIds.length+i+1}`, shell: s.settings.defaultShell, cwd: ws.path, status:'idle', createdAt:Date.now()}
          allIds.push(nid)
        }
        if(allIds.length===0){
          const nid=uid()
          terminals[nid]={ id:nid, workspaceId, title:'Terminal 1', shell: s.settings.defaultShell, cwd: ws.path, status:'idle', createdAt:Date.now()}
          allIds=[nid]
        }
        const newLayout = buildPreset(allIds, preset)
        return { terminals, workspaces: s.workspaces.map(w=> w.id===workspaceId ? {...w, layout: newLayout}: w), focusedTerminalId: allIds[0] ?? null }
      }),

      setFocusedTerminal: (id)=> set({ focusedTerminalId: id }),
      toggleMaximize: (id)=> set(s=>({ maximizedTerminalId: s.maximizedTerminalId===id ? null : id })),
      setSidebarCollapsed: (v)=> set({ sidebarCollapsed: v }),
      setSidebarWidth: (w)=> set({ sidebarWidth: Math.max(180, Math.min(420, w))}),
      setCommandPalette: (o)=> set({ commandPaletteOpen: o}),
      setSettingsOpen: (o)=> set({ settingsOpen: o}),
      updateSettings: (patch)=> set(s=>({ settings: {...s.settings, ...patch}})),
    }),
    {
      name: 'terminal-workspace-v1',
      partialize: (s) => ({
        workspaces: s.workspaces,
        terminals: s.terminals,
        settings: s.settings,
        sidebarWidth: s.sidebarWidth,
        activeWorkspaceId: s.activeWorkspaceId,
        sidebarCollapsed: s.sidebarCollapsed,
      }),
      // After rehydration, ensure layouts are initialized if missing
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // If layouts missing for seeded workspaces, create them
        // Note: this runs after persisted load; we need to check if any workspace has null layout but has terminals
        const hasAnyLayout = state.workspaces.some(w=>w.layout)
        if (!hasAnyLayout) {
          // seed layouts for w1,w2,w3 if terminals exist
          const byWs: Record<string,string[]> = {}
          Object.values(state.terminals).forEach(t=>{
            if(!byWs[t.workspaceId]) byWs[t.workspaceId]=[]
            byWs[t.workspaceId].push(t.id)
          })
          state.workspaces = state.workspaces.map(ws=>{
            if(ws.layout) return ws
            const ids = byWs[ws.id] ?? []
            if(ids.length===0) return ws
            let layout: LayoutNode | null = null
            if(ws.id==='w1' && ids.length>=2) layout = { type:'split', direction:'horizontal', ratio:0.55, first:{type:'leaf', terminalId:ids[0]}, second:{type:'leaf', terminalId:ids[1]} }
            else if(ws.id==='w2' && ids.length>=3) layout = { type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:ids[0]}, second:{ type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:ids[1]}, second:{type:'leaf', terminalId:ids[2]}} }
            else if(ws.id==='w3') layout = { type:'leaf', terminalId: ids[0] }
            else layout = buildPreset(ids, 'cols')
            return {...ws, layout}
          })
        }
      }
    }
  )
)

// Initialize layouts for first load if not persisted - synchronous hydration check
if (typeof window !== 'undefined') {
  // Zustand persist is async; ensure seeded layouts exist after mount via timeout
  setTimeout(()=>{
    const s = useAppStore.getState()
    const needsInit = s.workspaces.every(w=>!w.layout)
    if(needsInit){
      // trigger reinit by applying presets
      // we already handled via onRehydrate, but for fresh install where persist empty, ensure layout
      const byWs: Record<string,string[]> = {}
      Object.values(s.terminals).forEach(t=>{
        if(!byWs[t.workspaceId]) byWs[t.workspaceId]=[]
        byWs[t.workspaceId].push(t.id)
      })
      s.workspaces.forEach(ws=>{
        const ids = byWs[ws.id] ?? []
        if(ids.length && !ws.layout){
          let layout: LayoutNode | null = null
          if(ws.id==='w1' && ids.length>=2) layout = { type:'split', direction:'horizontal', ratio:0.55, first:{type:'leaf', terminalId:ids[0]}, second:{type:'leaf', terminalId:ids[1]} }
          else if(ws.id==='w2' && ids.length>=3) layout = { type:'split', direction:'horizontal', ratio:0.5, first:{type:'leaf', terminalId:ids[0]}, second:{ type:'split', direction:'vertical', ratio:0.5, first:{type:'leaf', terminalId:ids[1]}, second:{type:'leaf', terminalId:ids[2]}} }
          else layout = { type:'leaf', terminalId: ids[0] }
          if(layout) s.updateLayout(ws.id, layout)
        }
      })
    }
  }, 100)
}
