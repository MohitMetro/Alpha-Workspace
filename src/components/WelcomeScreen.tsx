import { useAppStore } from '../store/useAppStore'
import { FolderPlus, Terminal, Settings, Sparkles, ArrowRight, Clock, Folder } from 'lucide-react'

export function WelcomeScreen() {
  const { workspaces, setActiveWorkspace, createWorkspace } = useAppStore()
  const recent = [...workspaces].sort((a,b)=> b.lastOpenedAt - a.lastOpenedAt).slice(0,4)
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', background:'var(--bg)', overflowY:'auto' }}>
      <div style={{ maxWidth:720, width:'100%', margin:'0 auto', padding:'48px 24px' }}>
        <div style={{ textAlign:'center', marginBottom:36 }}>
          <div style={{ width:64, height:64, borderRadius:16, background:'linear-gradient(135deg, #7C5CFC 0%, #4F46E5 100%)', display:'grid', placeItems:'center', margin:'0 auto 16px', color:'white', boxShadow:'0 8px 24px rgba(124,92,252,0.35)' }}>
            <Terminal size={28}/>
          </div>
          <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:-0.8, color:'var(--text-primary)', marginBottom:8 }}>Terminal Workspace</h1>
          <p style={{ fontSize:13, color:'var(--text-muted)', maxWidth:420, margin:'0 auto', lineHeight:1.6 }}>A highly customizable workspace-based terminal environment. Organize projects, split terminals freely, and stay in flow.</p>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:28 }}>
          <button onClick={()=>{
            const p = prompt('Enter project folder path', 'C:\\Projects\\my-awesome-app')
            if(p) createWorkspace(p)
          }} style={{ height:84, borderRadius:12, background:'var(--surface-elevated)', border:'1px solid var(--border)', display:'flex', flexDirection:'column', alignItems:'flex-start', padding:16, cursor:'pointer', textAlign:'left', gap:8 }}>
            <div style={{ width:32, height:32, borderRadius:8, background:'var(--accent)', display:'grid', placeItems:'center', color:'white' }}><FolderPlus size={16}/></div>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)', display:'flex', alignItems:'center', gap:6 }}>New Workspace <ArrowRight size={12}/></div>
              <div style={{ fontSize:11.5, color:'var(--text-muted)' }}>Select a folder to get started</div>
            </div>
          </button>
          <button onClick={()=> useAppStore.getState().setCommandPalette(true)} style={{ height:84, borderRadius:12, background:'var(--surface-elevated)', border:'1px solid var(--border)', display:'flex', flexDirection:'column', alignItems:'flex-start', padding:16, cursor:'pointer', textAlign:'left', gap:8 }}>
            <div style={{ width:32, height:32, borderRadius:8, background:'var(--surface-active)', border:'1px solid var(--border)', display:'grid', placeItems:'center', color:'var(--text-secondary)' }}><Sparkles size={16}/></div>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>Open Command Palette</div>
              <div style={{ fontSize:11.5, color:'var(--text-muted)' }}>Ctrl + K — keyboard first</div>
            </div>
          </button>
        </div>

        <div style={{ background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:12, overflow:'hidden' }}>
          <div style={{ height:40, display:'flex', alignItems:'center', gap:8, padding:'0 16px', borderBottom:'1px solid var(--border-subtle)', fontSize:12, fontWeight:600, color:'var(--text-secondary)', letterSpacing:0.4 }}>
            <Clock size={14}/> RECENT WORKSPACES
          </div>
          {recent.length===0 ? (
            <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)', fontSize:12.5 }}>No recent workspaces</div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column' }}>
              {recent.map(ws=>(
                <button key={ws.id} onClick={()=>setActiveWorkspace(ws.id)} style={{ height:56, display:'flex', alignItems:'center', gap:12, padding:'0 16px', background:'transparent', border:'none', borderBottom:'1px solid var(--border-subtle)', cursor:'pointer', textAlign:'left', width:'100%' }} onMouseEnter={e=>e.currentTarget.style.background='var(--surface-hover)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  <div style={{ width:36, height:36, borderRadius:8, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', color:'var(--text-secondary)', fontWeight:700, fontSize:13 }}>{ws.name[0]}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>{ws.name}</div>
                    <div style={{ fontSize:11.5, color:'var(--text-muted)', display:'flex', alignItems:'center', gap:6 }}><Folder size={12}/>{ws.path}</div>
                  </div>
                  <ArrowRight size={14} style={{ color:'var(--text-muted)' }}/>
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginTop:20, display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap' }}>
          {[
            'Warp-style blocks','iTerm2 performance','VS Code palette','tmux splits','Raycast speed','Linear polish'
          ].map(t=>(
            <span key={t} style={{ fontSize:11, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border-subtle)', borderRadius:999, padding:'4px 10px' }}>{t}</span>
          ))}
        </div>

        <div style={{ marginTop:28, textAlign:'center', fontSize:11, color:'var(--text-muted)' }}>
          Press <kbd style={{ background:'var(--surface)', border:'1px solid var(--border)', borderBottomWidth:2, borderRadius:4, padding:'2px 6px', fontSize:10, fontFamily:'var(--font-mono)' }}>Ctrl + K</kbd> to jump anywhere • Drag terminals to rearrange • Double-click divider to reset
        </div>
      </div>
    </div>
  )
}
