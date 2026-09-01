import { useEffect } from 'react'
import { useAppStore } from './store/useAppStore'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { LayoutRenderer } from './components/LayoutRenderer'
import { CommandPalette } from './components/CommandPalette'
import { SettingsModal } from './components/SettingsModal'
import { WelcomeScreen } from './components/WelcomeScreen'

export default function App() {
  const { workspaces, activeWorkspaceId, settings, setCommandPalette, setSettingsOpen, createTerminal } = useAppStore()
  const activeWs = workspaces.find(w=>w.id===activeWorkspaceId)

  // apply theme & typography to document
  useEffect(()=>{
    document.documentElement.setAttribute('data-theme', settings.theme)
    document.documentElement.setAttribute('data-density', settings.density)
    document.documentElement.style.setProperty('--accent', settings.accent)
    document.documentElement.style.setProperty('--accent-hover', settings.accent)
    document.documentElement.style.setProperty('--accent-muted', settings.accent + '22')
    document.documentElement.style.setProperty('--accent-subtle', settings.accent + '1f')
    document.documentElement.style.setProperty('--accent-border', settings.accent + '52')
    document.documentElement.style.setProperty('--terminal-padding', settings.terminalPadding + 'px')
    document.documentElement.style.setProperty('--terminal-font-size', settings.terminalFontSize + 'px')
    // typography: map uiFont to proper stack
    const uiMap:Record<string,string> = {
      System: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", sans-serif',
      Inter: 'Inter, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
      Geist: 'Geist, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
    }
    document.documentElement.style.setProperty('--font-sans', uiMap[settings.uiFont] ?? uiMap.System)
    const monoMap:Record<string,string> = {
      'SF Mono': '"SFMono-Regular", "SF Mono", "Geist Mono", ui-monospace, monospace',
      'Geist Mono': '"Geist Mono", "SFMono-Regular", "SF Mono", ui-monospace, monospace',
      'Cascadia Code': '"Cascadia Code", "SFMono-Regular", ui-monospace, monospace',
      'JetBrains Mono': '"JetBrains Mono", "SFMono-Regular", ui-monospace, monospace',
      'IBM Plex Mono': '"IBM Plex Mono", "SFMono-Regular", ui-monospace, monospace',
    }
    document.documentElement.style.setProperty('--font-mono', monoMap[settings.terminalFont] ?? monoMap['SF Mono'])
  }, [settings.theme, settings.density, settings.accent, settings.terminalPadding, settings.terminalFontSize, settings.uiFont, settings.terminalFont])

  // keyboard shortcuts
  useEffect(()=>{
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase()==='k') { e.preventDefault(); setCommandPalette(true) }
      if (mod && e.shiftKey && e.key.toLowerCase()==='p') { e.preventDefault(); setCommandPalette(true) }
      if (mod && e.key===',') { e.preventDefault(); setSettingsOpen(true) }
      if (mod && e.shiftKey && e.key.toLowerCase()==='t') {
        e.preventDefault()
        if(activeWorkspaceId) createTerminal(activeWorkspaceId)
      }
      if (mod && e.shiftKey && e.key.toLowerCase()==='d') {
        e.preventDefault()
        const s=useAppStore.getState()
        if(s.focusedTerminalId) s.splitTerminal(s.focusedTerminalId, 'horizontal')
      }
      if (mod && e.shiftKey && e.key.toLowerCase()==='e') {
        e.preventDefault()
        const s=useAppStore.getState()
        if(s.focusedTerminalId) s.splitTerminal(s.focusedTerminalId, 'vertical')
      }
      if (mod && e.shiftKey && e.key.toLowerCase()==='w') {
        e.preventDefault()
        const s=useAppStore.getState()
        if(s.focusedTerminalId) s.closeTerminal(s.focusedTerminalId)
      }
      if (mod && e.key.toLowerCase()==='b') {
        // toggle sidebar - but avoid interfering with other
        if(!e.shiftKey){
          e.preventDefault()
          const s=useAppStore.getState()
          s.setSidebarCollapsed(!s.sidebarCollapsed)
        }
      }
      if (e.key==='Escape') {
        // close palette/settings handled inside component but also here
      }
    }
    window.addEventListener('keydown', onKey)
    return ()=> window.removeEventListener('keydown', onKey)
  }, [activeWorkspaceId, createTerminal, setCommandPalette, setSettingsOpen])

  return (
    <div style={{ height:'100vh', width:'100vw', display:'flex', flexDirection:'column', background:'var(--bg)', color:'var(--text-primary)', overflow:'hidden' }}>
      {/* fake titlebar for desktop feel */}
      <div style={{ height:28, background:'var(--sidebar-bg)', borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', padding:'0 10px', gap:8, flexShrink:0 } as React.CSSProperties}>
        <div style={{ display:'flex', gap:6 }}>
          <div style={{ width:12, height:12, borderRadius:'50%', background:'#FF5F56', border:'1px solid rgba(0,0,0,0.15)' }}/>
          <div style={{ width:12, height:12, borderRadius:'50%', background:'#FFBD2E', border:'1px solid rgba(0,0,0,0.15)' }}/>
          <div style={{ width:12, height:12, borderRadius:'50%', background:'#27C93F', border:'1px solid rgba(0,0,0,0.15)' }}/>
        </div>
        <div style={{ flex:1, textAlign:'center', fontSize:11, fontWeight:500, color:'var(--text-muted)', letterSpacing:0.2 }}>Terminal Workspace — {activeWs ? activeWs.name : 'Welcome'}</div>
        <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{activeWs?.path?.split(/[/\\]/).pop() || ''}</div>
      </div>

      <div style={{ flex:1, display:'flex', minHeight:0, overflow:'hidden' }}>
        <Sidebar />
        <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0, minHeight:0, background:'var(--bg)' }}>
          {activeWs ? (
            <>
              <TopBar />
              <div style={{ flex:1, display:'flex', flexDirection:'column', minHeight:0, overflow:'hidden' }}>
                <LayoutRenderer workspaceId={activeWs.id} layout={activeWs.layout}/>
              </div>
              {/* status footer — refined */}
              <div style={{ height:22, background:'var(--topbar-bg)', borderTop:'1px solid var(--border-subtle)', display:'flex', alignItems:'center', gap:10, padding:'0 10px', fontSize:11, color:'var(--text-muted)', flexShrink:0, letterSpacing:0.1 }}>
                <span style={{ display:'flex', alignItems:'center', gap:6, fontWeight:500 }}><span style={{ width:6, height:6, borderRadius:'50%', background:'var(--success)', boxShadow:'0 0 6px rgba(76,175,122,0.4)' }}/> {Object.values(useAppStore.getState().terminals).filter(t=>t.workspaceId===activeWs.id).length} terminals</span>
                <span style={{ width:1, height:12, background:'var(--border-subtle)', display:'inline-block' }}/>
                <span style={{ fontFamily:'var(--font-mono)', fontSize:10.5, color:'var(--text-secondary)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:380 }}>{activeWs.path}</span>
                <span style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:6, fontSize:10.5 }}>
                  <span style={{ display:'flex', alignItems:'center', gap:4 }}><span style={{ width:14, height:14, borderRadius:4, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', fontSize:9, fontFamily:'var(--font-mono)' }}>Aa</span> {settings.terminalFontSize}px</span>
                  <span style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:5, padding:'1px 6px', fontSize:10, textTransform:'capitalize' }}>{settings.theme}</span>
                </span>
              </div>
            </>
          ) : (
            <WelcomeScreen />
          )}
        </div>
      </div>

      <CommandPalette />
      <SettingsModal />
    </div>
  )
}
