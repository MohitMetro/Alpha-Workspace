import { useAppStore } from '../store/useAppStore'
import { Plus, LayoutGrid, Maximize2, Search, MoreHorizontal, GitBranch, Dot, FolderOpen, Command, Settings } from 'lucide-react'
import { useState } from 'react'

export function TopBar() {
  const { workspaces, activeWorkspaceId, createTerminal, applyPreset, setCommandPalette } = useAppStore()
  const ws = workspaces.find(w=>w.id===activeWorkspaceId)
  const [presetOpen, setPresetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  if(!ws) return (
    <div style={{ height:40, background:'var(--topbar-bg)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 16px', color:'var(--text-muted)', fontSize:12.5 }}>
      No workspace selected
    </div>
  )

  return (
    <div style={{ height:40, background:'var(--topbar-bg)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:12, padding:'0 12px', flexShrink:0 }}>
      {/* path */}
      <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0, flex:1 }}>
        <div style={{ width:7, height:7, borderRadius:'50%', background:'var(--success)', boxShadow:'0 0 8px rgba(34,197,94,0.5)', flexShrink:0 }}/>
        <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', whiteSpace:'nowrap' }}>{ws.name}</div>
        <div style={{ width:1, height:16, background:'var(--border)', flexShrink:0 }}/>
        <div style={{ display:'flex', alignItems:'center', gap:6, color:'var(--text-muted)', fontSize:12, minWidth:0 }}>
          <FolderOpen size={13}/>
          <span style={{ whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:240 }}>{ws.path}</span>
        </div>
        <div style={{ height:18, borderRadius:999, background:'var(--surface)', border:'1px solid var(--border)', display:'flex', alignItems:'center', gap:5, padding:'0 8px', fontSize:11, color:'var(--text-secondary)', flexShrink:0 }}>
          <GitBranch size={12}/>
          <span style={{ fontWeight:500 }}>{ws.gitBranch ?? 'main'}</span>
          {ws.gitDirty && <span style={{ width:6, height:6, borderRadius:'50%', background:'var(--warning)' }}/>}
        </div>
      </div>

      {/* actions */}
      <div style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0 }}>
        <div style={{ position:'relative', display:'flex', alignItems:'center', gap:6 }}>
          <button onClick={()=>createTerminal(ws.id)} style={{ height:28, borderRadius:7, background:'var(--accent)', color:'white', border:'none', display:'flex', alignItems:'center', gap:6, padding:'0 12px', fontSize:12.5, fontWeight:600, cursor:'pointer' }}>
            <Plus size={14}/> Terminal
          </button>

          <div style={{ position:'relative' }}>
            <button onClick={()=>setPresetOpen(v=>!v)} style={{ height:28, borderRadius:7, background:'var(--surface)', border:'1px solid var(--border)', display:'flex', alignItems:'center', gap:6, padding:'0 10px', fontSize:12.5, color:'var(--text-secondary)', cursor:'pointer' }}>
              <LayoutGrid size={14}/> Layout
            </button>
            {presetOpen && (
              <div style={{ position:'absolute', right:0, top:34, width:220, background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:8, boxShadow:'var(--shadow-md)', padding:6, zIndex:50 }} onMouseLeave={()=>setPresetOpen(false)}>
                <div style={{ fontSize:10, fontWeight:600, letterSpacing:0.6, color:'var(--text-muted)', padding:'4px 8px' }}>LAYOUT PRESETS</div>
                {[
                  { id:'single', label:'Single', desc:'One terminal' },
                  { id:'cols', label:'Two Columns', desc:'Side by side' },
                  { id:'rows', label:'Two Rows', desc:'Stacked' },
                  { id:'main-side', label:'Main + Side', desc:'60/40 split' },
                  { id:'grid', label:'Four Grid', desc:'2×2 terminals' },
                ].map(p=>(
                  <button key={p.id} onClick={()=>{ applyPreset(ws.id, p.id as any); setPresetOpen(false)}} style={{ width:'100%', borderRadius:6, background:'transparent', border:'none', display:'flex', flexDirection:'column', alignItems:'flex-start', padding:'8px 10px', cursor:'pointer', textAlign:'left' }} onMouseEnter={e=> (e.currentTarget.style.background='var(--surface-hover)')} onMouseLeave={e=> (e.currentTarget.style.background='transparent')}>
                    <span style={{ fontSize:12.5, fontWeight:600, color:'var(--text-primary)' }}>{p.label}</span>
                    <span style={{ fontSize:11, color:'var(--text-muted)' }}>{p.desc}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ width:1, height:18, background:'var(--border)', margin:'0 2px' }}/>

        <button onClick={()=>setCommandPalette(true)} style={{ width:28, height:28, borderRadius:7, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
          <Command size={14}/>
        </button>
        <button style={{ width:28, height:28, borderRadius:7, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
          <Search size={14}/>
        </button>
        <div style={{ position:'relative' }}>
          <button onClick={()=>setMenuOpen(v=>!v)} style={{ width:28, height:28, borderRadius:7, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
            <MoreHorizontal size={14}/>
          </button>
          {menuOpen && (
            <div style={{ position:'absolute', right:0, top:32, width:180, background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:8, boxShadow:'var(--shadow-md)', padding:4, zIndex:50 }} onMouseLeave={()=>setMenuOpen(false)}>
              <button onClick={()=>{setMenuOpen(false); useAppStore.getState().setSettingsOpen(true)}} style={{ width:'100%', height:28, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12.5, color:'var(--text-secondary)' }}><Settings size={14}/> Settings</button>
              <button style={{ width:'100%', height:28, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12.5, color:'var(--text-secondary)' }}><Maximize2 size={14}/> Toggle Fullscreen</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
