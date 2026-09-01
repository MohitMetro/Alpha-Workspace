import { useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { Plus, Folder, Search, Settings, ChevronDown, ChevronRight, Pin, MoreHorizontal, Trash2, Copy, FolderOpen, Edit3, GripVertical, Command, Terminal, Sparkles } from 'lucide-react'

export function Sidebar() {
  const { workspaces, activeWorkspaceId, setActiveWorkspace, createWorkspace, renameWorkspace, deleteWorkspace, duplicateWorkspace, togglePin, sidebarCollapsed, setSidebarCollapsed, sidebarWidth, setSidebarWidth } = useAppStore()
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editVal, setEditVal] = useState('')
  const [ctxMenu, setCtxMenu] = useState<{id:string,x:number,y:number}|null>(null)
  const [dragIdx, setDragIdx] = useState<number|null>(null)

  const filtered = workspaces.filter(w=> w.name.toLowerCase().includes(search.toLowerCase()) || w.path.toLowerCase().includes(search.toLowerCase()))
  const pinned = filtered.filter(w=>w.pinned)
  const others = filtered.filter(w=>!w.pinned)
  const recent = [...workspaces].sort((a,b)=> b.lastOpenedAt - a.lastOpenedAt).slice(0,3)

  if (sidebarCollapsed) {
    return (
      <div style={{ width: 56, background:'var(--sidebar-bg)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', alignItems:'center', padding:'12px 0', gap:12, flexShrink:0 }}>
        <button onClick={()=>setSidebarCollapsed(false)} style={{ width:36, height:36, borderRadius:8, background:'var(--accent)', color:'white', border:'none', display:'grid', placeItems:'center', cursor:'pointer' }}>
          <Terminal size={16}/>
        </button>
        <div style={{ width:'100%', height:1, background:'var(--border-subtle)', margin:'4px 0' }}/>
        {workspaces.slice(0,6).map(w=>(
          <button key={w.id} onClick={()=>setActiveWorkspace(w.id)} title={w.name}
            style={{ width:36, height:36, borderRadius:8, background: activeWorkspaceId===w.id ? 'var(--surface-active)' : 'transparent', border: activeWorkspaceId===w.id ? '1px solid var(--border)' : '1px solid transparent', color: activeWorkspaceId===w.id ? 'var(--accent)' : 'var(--text-secondary)', display:'grid', placeItems:'center', cursor:'pointer' }}>
            <span style={{ fontSize:12, fontWeight:600 }}>{w.name[0].toUpperCase()}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div style={{ width: sidebarWidth, background:'var(--sidebar-bg)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', flexShrink:0, position:'relative' }}>
      {/* header */}
      <div style={{ height:44, display:'flex', alignItems:'center', gap:8, padding:'0 12px', borderBottom:'1px solid var(--border-subtle)', flexShrink:0 }}>
        <div style={{ width:28, height:28, borderRadius:7, background:'var(--accent)', display:'grid', placeItems:'center', color:'white' }}>
          <Terminal size={14} />
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:12.5, fontWeight:600, letterSpacing:-0.2, color:'var(--text-primary)' }}>Workspace</div>
          <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:-2 }}>Terminal Manager</div>
        </div>
        <button onClick={()=>setSidebarCollapsed(true)} style={{ width:24, height:24, borderRadius:6, border:'1px solid var(--border)', background:'var(--surface)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
          <ChevronDown size={14} style={{ transform:'rotate(90deg)' }}/>
        </button>
      </div>

      {/* new workspace */}
      <div style={{ padding:12, display:'flex', flexDirection:'column', gap:10 }}>
        <button onClick={()=>{
          const input = prompt('Enter project folder path:', 'C:\\Projects\\my-new-app')
          if(input) createWorkspace(input)
        }} style={{ height:32, borderRadius:8, background:'var(--accent)', color:'white', border:'none', display:'flex', alignItems:'center', justifyContent:'center', gap:6, fontSize:12.5, fontWeight:600, cursor:'pointer', boxShadow:'0 1px 2px rgba(0,0,0,0.2)' }}>
          <Plus size={14}/> New Workspace
        </button>

        <div style={{ position:'relative' }}>
          <Search size={14} style={{ position:'absolute', left:9, top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)' }}/>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search workspaces…" style={{ width:'100%', height:30, borderRadius:7, border:'1px solid var(--border)', background:'var(--surface)', color:'var(--text-primary)', paddingLeft:28, paddingRight:10, fontSize:12.5, outline:'none' }}/>
        </div>
      </div>

      <div style={{ flex:1, overflowY:'auto', padding:'4px 8px', display:'flex', flexDirection:'column', gap:14 }} className="no-scrollbar">

        {pinned.length>0 && (
          <div>
            <div style={{ fontSize:10, fontWeight:600, letterSpacing:0.8, color:'var(--text-muted)', padding:'4px 8px', display:'flex', alignItems:'center', gap:6 }}>
              <Pin size={10}/> PINNED
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:1 }}>
              {pinned.map((w,idx)=> {
                const globalIdx = workspaces.findIndex(x=>x.id===w.id)
                return (
                <div key={w.id}
                  draggable
                  onDragStart={()=>setDragIdx(globalIdx)}
                  onDragOver={e=>{e.preventDefault(); if(dragIdx!==null && dragIdx!==globalIdx){ const {reorderWorkspaces}=useAppStore.getState(); reorderWorkspaces(dragIdx, globalIdx); setDragIdx(globalIdx) } }}
                  onDragEnd={()=>setDragIdx(null)}
                  onClick={()=>setActiveWorkspace(w.id)}
                  onContextMenu={e=>{e.preventDefault(); setCtxMenu({id:w.id, x:e.clientX, y:e.clientY})}}
                  style={{ height:34, borderRadius:7, background: activeWorkspaceId===w.id ? 'var(--surface-active)' : 'transparent', border: activeWorkspaceId===w.id ? '1px solid var(--border)' : '1px solid transparent', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', position:'relative' }}>
                  <div style={{ width:22, height:22, borderRadius:6, background: activeWorkspaceId===w.id ? 'var(--accent-subtle)' : 'var(--surface)', border:'1px solid var(--border-subtle)', display:'grid', placeItems:'center', color: activeWorkspaceId===w.id ? 'var(--accent)' : 'var(--text-secondary)', fontSize:11, fontWeight:600 }}>
                    {w.name[0].toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    {editingId===w.id ? (
                      <input autoFocus value={editVal} onChange={e=>setEditVal(e.target.value)} onBlur={()=>{ if(editVal.trim()) renameWorkspace(w.id, editVal.trim()); setEditingId(null)}} onKeyDown={e=>{ if(e.key==='Enter'){ if(editVal.trim()) renameWorkspace(w.id, editVal.trim()); setEditingId(null)} if(e.key==='Escape') setEditingId(null)}} style={{ width:'100%', background:'var(--bg-elevated)', border:'1px solid var(--accent-border)', borderRadius:5, padding:'2px 6px', fontSize:12.5, color:'var(--text-primary)', outline:'none' }}/>
                    ) : (
                      <>
                        <div style={{ fontSize:12.5, fontWeight: activeWorkspaceId===w.id ? 600:500, color: activeWorkspaceId===w.id ? 'var(--text-primary)' : 'var(--text-secondary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', lineHeight:'14px' }}>{w.name}</div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', lineHeight:'12px' }}>{w.path}</div>
                      </>
                    )}
                  </div>
                  {activeWorkspaceId===w.id && <div style={{ width:6, height:6, borderRadius:'50%', background:'var(--accent)', flexShrink:0 }}/>}
                  <GripVertical size={12} style={{ color:'var(--text-muted)', opacity:0.5 }}/>
                </div>
              )})}
            </div>
          </div>
        )}

        <div>
          <div style={{ fontSize:10, fontWeight:600, letterSpacing:0.8, color:'var(--text-muted)', padding:'4px 8px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <span style={{ display:'flex', alignItems:'center', gap:6 }}><Folder size={10}/> WORKSPACES <span style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'0 5px', fontSize:10 }}>{others.length}</span></span>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:1 }}>
            {others.map(w=>{
              const globalIdx = workspaces.findIndex(x=>x.id===w.id)
              return (
              <div key={w.id}
                draggable
                onDragStart={()=>setDragIdx(globalIdx)}
                onDragOver={e=>{e.preventDefault(); if(dragIdx!==null && dragIdx!==globalIdx){ const {reorderWorkspaces}=useAppStore.getState(); reorderWorkspaces(dragIdx, globalIdx); setDragIdx(globalIdx)}}}
                onDragEnd={()=>setDragIdx(null)}
                onClick={()=>setActiveWorkspace(w.id)}
                onContextMenu={e=>{e.preventDefault(); setCtxMenu({id:w.id, x:e.clientX, y:e.clientY})}}
                style={{ height:34, borderRadius:7, background: activeWorkspaceId===w.id ? 'var(--surface-active)' : 'transparent', border: activeWorkspaceId===w.id ? '1px solid var(--border)' : '1px solid transparent', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer' }}>
                <div style={{ width:22, height:22, borderRadius:6, background: activeWorkspaceId===w.id ? 'var(--accent-subtle)' : 'var(--surface)', border:'1px solid var(--border-subtle)', display:'grid', placeItems:'center', color: activeWorkspaceId===w.id ? 'var(--accent)' : 'var(--text-secondary)', fontSize:11, fontWeight:600 }}>
                  {w.name[0].toUpperCase()}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  {editingId===w.id ? (
                    <input autoFocus value={editVal} onChange={e=>setEditVal(e.target.value)} onBlur={()=>{ if(editVal.trim()) renameWorkspace(w.id, editVal.trim()); setEditingId(null)}} onKeyDown={e=>{ if(e.key==='Enter'){ if(editVal.trim()) renameWorkspace(w.id, editVal.trim()); setEditingId(null)} if(e.key==='Escape') setEditingId(null)}} style={{ width:'100%', background:'var(--bg-elevated)', border:'1px solid var(--accent-border)', borderRadius:5, padding:'2px 6px', fontSize:12.5, color:'var(--text-primary)', outline:'none' }}/>
                  ) : (
                    <>
                      <div style={{ fontSize:12.5, fontWeight: activeWorkspaceId===w.id ? 600:500, color: activeWorkspaceId===w.id ? 'var(--text-primary)' : 'var(--text-secondary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', lineHeight:'14px' }}>{w.name}</div>
                      <div style={{ fontSize:11, color:'var(--text-muted)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', lineHeight:'12px' }}>{w.path}</div>
                    </>
                  )}
                </div>
                {activeWorkspaceId===w.id && <div style={{ width:6, height:6, borderRadius:'50%', background:'var(--accent)', flexShrink:0 }}/>}
              </div>
            )})}
            {others.length===0 && <div style={{ padding:'8px 12px', fontSize:12, color:'var(--text-muted)' }}>No workspaces — create one</div>}
          </div>
        </div>

        <div>
          <div style={{ fontSize:10, fontWeight:600, letterSpacing:0.8, color:'var(--text-muted)', padding:'4px 8px', display:'flex', alignItems:'center', gap:6 }}>
            <Sparkles size={10}/> RECENT
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:1 }}>
            {recent.map(w=>(
              <button key={w.id} onClick={()=>setActiveWorkspace(w.id)} style={{ height:28, borderRadius:6, background:'transparent', border:'1px solid transparent', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', textAlign:'left', width:'100%' }}>
                <div style={{ width:5, height:5, borderRadius:'50%', background: w.gitDirty ? 'var(--warning)' : 'var(--success)', flexShrink:0 }}/>
                <span style={{ fontSize:12, color:'var(--text-secondary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', flex:1 }}>{w.name}</span>
                <span style={{ fontSize:10, color:'var(--text-muted)' }}>{w.gitBranch}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* footer */}
      <div style={{ padding:10, borderTop:'1px solid var(--border-subtle)', display:'flex', flexDirection:'column', gap:6, flexShrink:0 }}>
        <button onClick={()=>useAppStore.getState().setCommandPalette(true)} style={{ height:30, borderRadius:7, background:'var(--surface)', border:'1px solid var(--border)', display:'flex', alignItems:'center', gap:8, padding:'0 10px', cursor:'pointer', color:'var(--text-secondary)', fontSize:12.5 }}>
          <Command size={14}/> Command Palette <span style={{ marginLeft:'auto', fontSize:11, background:'var(--surface-active)', border:'1px solid var(--border)', borderRadius:5, padding:'1px 5px', color:'var(--text-muted)' }}>⌘K</span>
        </button>
        <div style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 2px' }}>
          <div style={{ width:26, height:26, borderRadius:'50%', background:'linear-gradient(135deg, #7C5CFC, #4F46E5)', display:'grid', placeItems:'center', color:'white', fontSize:11, fontWeight:700 }}>MM</div>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:12, fontWeight:600, color:'var(--text-primary)' }}>Mohit Makadia</div>
            <div style={{ fontSize:11, color:'var(--text-muted)' }}>Pro • v2.4.1</div>
          </div>
          <button onClick={()=>useAppStore.getState().setSettingsOpen(true)} style={{ width:26, height:26, borderRadius:6, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
            <Settings size={14}/>
          </button>
        </div>
      </div>

      {/* resize handle */}
      <div onMouseDown={e=>{
        const startX=e.clientX
        const startW=sidebarWidth
        const onMove=(ev:MouseEvent)=> setSidebarWidth(startW + ev.clientX - startX)
        const onUp=()=>{ window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)}
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }} style={{ position:'absolute', right:0, top:0, bottom:0, width:4, cursor:'col-resize', zIndex:10 }}/>

      {/* context menu */}
      {ctxMenu && (
        <div style={{ position:'fixed', left:ctxMenu.x, top:ctxMenu.y, width:200, background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:8, boxShadow:'var(--shadow-md)', padding:4, zIndex:1000 }} onMouseLeave={()=>setCtxMenu(null)}>
          {[
            { label:'Open', icon:FolderOpen, action:()=>{ setActiveWorkspace(ctxMenu.id); setCtxMenu(null)} },
            { label:'Rename', icon:Edit3, action:()=>{ const w=workspaces.find(x=>x.id===ctxMenu.id); if(w){ setEditVal(w.name); setEditingId(w.id)} setCtxMenu(null)} },
            { label: workspaces.find(w=>w.id===ctxMenu.id)?.pinned ? 'Unpin' : 'Pin', icon:Pin, action:()=>{ togglePin(ctxMenu.id); setCtxMenu(null)} },
            { label:'Duplicate', icon:Copy, action:()=>{ duplicateWorkspace(ctxMenu.id); setCtxMenu(null)} },
            { label:'Open in Explorer', icon:Folder, action:()=>{ alert('Open folder: '+workspaces.find(w=>w.id===ctxMenu.id)?.path); setCtxMenu(null)} },
            { label:'Remove Workspace', icon:Trash2, danger:true, action:()=>{ if(confirm('Remove workspace?')) deleteWorkspace(ctxMenu.id); setCtxMenu(null)} },
          ].map((it,i)=>(
            <button key={i} onClick={it.action} style={{ width:'100%', height:28, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', color: it.danger ? 'var(--danger)' : 'var(--text-secondary)', fontSize:12.5, textAlign:'left' }}>
              <it.icon size={14}/> {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
