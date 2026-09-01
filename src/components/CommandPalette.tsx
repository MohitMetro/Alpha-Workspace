import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { Command, Search, Terminal, LayoutGrid, Palette, Settings, FolderPlus, Trash2, Copy, Maximize2, Split } from 'lucide-react'

interface Cmd {
  id: string
  label: string
  desc?: string
  icon: any
  action: ()=>void
  keywords: string
}

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPalette, workspaces, activeWorkspaceId, setActiveWorkspace, createTerminal, createWorkspace, setSettingsOpen, settings, updateSettings, applyPreset } = useAppStore()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)

  const commands: Cmd[] = useMemo(()=>{
    const wsId = activeWorkspaceId
    const list: Cmd[] = [
      { id:'new-term', label:'New Terminal', desc:'Create terminal in current workspace', icon:Terminal, keywords:'new terminal create', action:()=> wsId && createTerminal(wsId) },
      { id:'split-right', label:'Split Terminal Right', icon:Split, keywords:'split horizontal right', action:()=>{
        const s = useAppStore.getState()
        const fid = s.focusedTerminalId
        if(fid) s.splitTerminal(fid, 'horizontal')
      }},
      { id:'split-down', label:'Split Terminal Down', icon:Split, keywords:'split vertical down', action:()=>{
        const s = useAppStore.getState()
        const fid = s.focusedTerminalId
        if(fid) s.splitTerminal(fid, 'vertical')
      }},
      { id:'close-term', label:'Close Terminal', icon:Trash2, keywords:'close kill', action:()=>{
        const s=useAppStore.getState()
        if(s.focusedTerminalId) s.closeTerminal(s.focusedTerminalId)
      }},
      { id:'toggle-sidebar', label:'Toggle Sidebar', icon:LayoutGrid, keywords:'sidebar', action:()=>{
        const s=useAppStore.getState()
        s.setSidebarCollapsed(!s.sidebarCollapsed)
      }},
      { id:'open-settings', label:'Open Settings', icon:Settings, keywords:'settings preferences', action:()=> setSettingsOpen(true)},
      { id:'new-workspace', label:'Create Workspace', icon:FolderPlus, keywords:'workspace create new', action:()=>{
        const p = prompt('Folder path', 'C:\\Projects\\new-app')
        if(p) createWorkspace(p)
      }},
      { id:'theme-midnight', label:'Theme: Midnight', icon:Palette, keywords:'theme midnight dark', action:()=> updateSettings({ theme:'midnight'})},
      { id:'theme-carbon', label:'Theme: Carbon', icon:Palette, keywords:'theme carbon', action:()=> updateSettings({ theme:'carbon'})},
      { id:'theme-dracula', label:'Theme: Dracula', icon:Palette, keywords:'theme dracula', action:()=> updateSettings({ theme:'dracula'})},
      { id:'theme-tokyo', label:'Theme: Tokyo Night', icon:Palette, keywords:'theme tokyo', action:()=> updateSettings({ theme:'tokyo'})},
      { id:'theme-nord', label:'Theme: Nord', icon:Palette, keywords:'theme nord', action:()=> updateSettings({ theme:'nord'})},
      { id:'preset-grid', label:'Layout: Four Grid', icon:LayoutGrid, keywords:'layout grid four', action:()=> wsId && applyPreset(wsId, 'grid')},
      { id:'preset-main', label:'Layout: Main + Side', icon:LayoutGrid, keywords:'layout main side', action:()=> wsId && applyPreset(wsId, 'main-side')},
    ]
    // workspace switchers
    workspaces.forEach(ws=>{
      list.push({ id:'sw-'+ws.id, label:`Switch to ${ws.name}`, desc: ws.path, icon:Copy, keywords:`switch workspace ${ws.name} ${ws.path}`, action:()=> setActiveWorkspace(ws.id) })
    })
    return list
  }, [workspaces, activeWorkspaceId, createTerminal, createWorkspace, setSettingsOpen, updateSettings, applyPreset, setActiveWorkspace])

  const filtered = useMemo(()=>{
    if(!query) return commands.slice(0,8)
    const q=query.toLowerCase()
    return commands.filter(c=> (c.label + ' ' + (c.desc||'') + ' ' + c.keywords).toLowerCase().includes(q)).slice(0,8)
  }, [commands, query])

  useEffect(()=>{
    if(!commandPaletteOpen) return
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='ArrowDown'){ e.preventDefault(); setSelected(s=> Math.min(filtered.length-1, s+1))}
      if(e.key==='ArrowUp'){ e.preventDefault(); setSelected(s=> Math.max(0, s-1))}
      if(e.key==='Enter'){
        e.preventDefault()
        filtered[selected]?.action()
        setCommandPalette(false)
        setQuery('')
        setSelected(0)
      }
      if(e.key==='Escape'){ setCommandPalette(false); setQuery(''); }
    }
    window.addEventListener('keydown', onKey)
    return ()=> window.removeEventListener('keydown', onKey)
  }, [commandPaletteOpen, filtered, selected, setCommandPalette])

  useEffect(()=>{
    if(commandPaletteOpen) setSelected(0)
  }, [query, commandPaletteOpen])

  if(!commandPaletteOpen) return null

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', backdropFilter:'blur(6px)', display:'grid', placeItems:'start center', paddingTop:'14vh', zIndex:1000 }} onClick={()=>setCommandPalette(false)}>
      <div onClick={e=>e.stopPropagation()} style={{ width:560, maxWidth:'92vw', background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:12, boxShadow:'0 16px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)', overflow:'hidden' }}>
        <div style={{ height:48, display:'flex', alignItems:'center', gap:10, padding:'0 14px', borderBottom:'1px solid var(--border-subtle)' }}>
          <Search size={16} style={{ color:'var(--text-muted)' }}/>
          <input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Type a command or search…" style={{ flex:1, background:'transparent', border:'none', outline:'none', color:'var(--text-primary)', fontSize:14, fontWeight:500 }}/>
          <span style={{ fontSize:11, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:5, padding:'2px 6px' }}>ESC</span>
        </div>
        <div style={{ maxHeight:360, overflowY:'auto', padding:6 }}>
          {filtered.length===0 && <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)', fontSize:12.5 }}>No commands found</div>}
          {filtered.map((c,i)=>{
            const active=i===selected
            return (
              <button key={c.id} onMouseEnter={()=>setSelected(i)} onClick={()=>{ c.action(); setCommandPalette(false); setQuery('')}} style={{ width:'100%', display:'flex', alignItems:'center', gap:12, padding:'10px 12px', borderRadius:8, background: active ? 'var(--accent-subtle)' : 'transparent', border: active ? '1px solid var(--accent-border)' : '1px solid transparent', cursor:'pointer', textAlign:'left' }}>
                <div style={{ width:30, height:30, borderRadius:7, background: active ? 'var(--accent)' : 'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', color: active ? 'white' : 'var(--text-secondary)' }}>
                  <c.icon size={14}/>
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color: active ? 'var(--text-primary)' : 'var(--text-primary)' }}>{c.label}</div>
                  {c.desc && <div style={{ fontSize:11, color:'var(--text-muted)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{c.desc}</div>}
                </div>
                {active && <div style={{ fontSize:11, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:5, padding:'2px 6px' }}>↵</div>}
              </button>
            )
          })}
        </div>
        <div style={{ height:36, display:'flex', alignItems:'center', gap:12, padding:'0 12px', borderTop:'1px solid var(--border-subtle)', background:'var(--surface)', fontSize:11, color:'var(--text-muted)' }}>
          <span style={{ display:'flex', alignItems:'center', gap:4 }}><kbd style={{ background:'var(--bg-elevated)', border:'1px solid var(--border)', borderBottomWidth:2, borderRadius:4, padding:'1px 5px', fontSize:10 }}>↑↓</kbd> Navigate</span>
          <span style={{ display:'flex', alignItems:'center', gap:4 }}><kbd style={{ background:'var(--bg-elevated)', border:'1px solid var(--border)', borderBottomWidth:2, borderRadius:4, padding:'1px 5px', fontSize:10 }}>↵</kbd> Select</span>
          <span style={{ marginLeft:'auto' }}>Tip: Try "theme" or "split"</span>
        </div>
      </div>
    </div>
  )
}
