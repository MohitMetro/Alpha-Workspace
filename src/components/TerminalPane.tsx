import { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { SearchAddon } from '@xterm/addon-search'
import '@xterm/xterm/css/xterm.css'
import { useAppStore } from '../store/useAppStore'
import { executeCommand, pseudoPrompt } from '../utils/shellEmulator'
import { getTerminalTheme } from '../utils/terminalThemes'
import { MoreHorizontal, X, Split, Maximize2, Minimize2, Copy, Trash2, Edit3, RotateCw, Search as SearchIcon } from 'lucide-react'

export function TerminalPane({ terminalId }: { terminalId: string }) {
  const { terminals, focusedTerminalId, setFocusedTerminal, closeTerminal, splitTerminal, duplicateTerminal, renameTerminal, toggleMaximize, maximizedTerminalId, settings, updateSettings } = useAppStore()
  const t = terminals[terminalId]
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const searchRef = useRef<SearchAddon | null>(null)
  const [cwd, setCwd] = useState(t?.cwd ?? '')
  const cwdRef = useRef(cwd)
  useEffect(()=>{ cwdRef.current = cwd }, [cwd])
  const [showSearch, setShowSearch] = useState(false)
  const [searchVal, setSearchVal] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [headerHover, setHeaderHover] = useState(false)
  const isFocused = focusedTerminalId === terminalId
  const isMaximized = maximizedTerminalId === terminalId

  // resolve font family with Apple-like fallbacks
  const resolveMono = (f:string)=>{
    const map:Record<string,string> = {
      'SF Mono': '"SFMono-Regular", "SF Mono", "Geist Mono", "Cascadia Code", ui-monospace, monospace',
      'Geist Mono': '"Geist Mono", "SFMono-Regular", "SF Mono", "Cascadia Code", ui-monospace, monospace',
      'Cascadia Code': '"Cascadia Code", "SFMono-Regular", "SF Mono", ui-monospace, monospace',
      'JetBrains Mono': '"JetBrains Mono", "SFMono-Regular", "SF Mono", ui-monospace, monospace',
      'IBM Plex Mono': '"IBM Plex Mono", "SFMono-Regular", ui-monospace, monospace',
    }
    return map[f] ?? f
  }

  // xterm init
  useEffect(()=>{
    if(!containerRef.current || !t) return
    const theme = getTerminalTheme(settings.theme as any, settings.accent)
    const term = new Terminal({
      fontFamily: resolveMono(settings.terminalFont),
      fontSize: settings.terminalFontSize,
      lineHeight: settings.terminalLineHeight,
      letterSpacing: settings.terminalLetterSpacing,
      cursorStyle: settings.cursorStyle,
      cursorBlink: settings.cursorBlink,
      scrollback: settings.scrollback,
      theme: {
        ...theme,
        background: 'transparent',
      },
      allowTransparency: true,
      convertEol: true,
    })
    const fit = new FitAddon()
    const links = new WebLinksAddon()
    const searchAddon = new SearchAddon()
    term.loadAddon(fit)
    term.loadAddon(links)
    term.loadAddon(searchAddon)
    term.open(containerRef.current)
    fit.fit()
    termRef.current = term
    fitRef.current = fit
    searchRef.current = searchAddon

    // initial banner
    term.writeln(`\x1b[90mTerminal \x1b[0m\x1b[1m${t.title}\x1b[0m \x1b[90m— ${t.shell} — ${t.cwd}\x1b[0m`)
    term.writeln(`\x1b[90mType \x1b[36mhelp\x1b[90m for commands • \x1b[36mCtrl+K\x1b[90m for palette • Drag header to move\x1b[0m`)
    term.writeln('')
    term.write(pseudoPrompt(cwdRef.current || t.cwd))

    let inputBuf = ''
    let history: string[] = []
    let histIdx = -1

    const onData = term.onData(async (data)=>{
      // Handle special keys
      if (data === '\r') { // Enter
        term.writeln('')
        const cmd = inputBuf.trim()
        inputBuf = ''
        histIdx = -1
        if (cmd==='clear') {
          term.clear()
        } else {
          await executeCommand(cmd, {
            cwd: cwdRef.current,
            setCwd: (v)=> setCwd(v),
            term: { write: (s)=> term.write(s), writeln: (s)=> term.writeln(s) },
            env: {},
            history
          })
        }
        term.write(pseudoPrompt(cwdRef.current))
      } else if (data === '\u007F') { // backspace
        if (inputBuf.length>0) {
          inputBuf = inputBuf.slice(0,-1)
          term.write('\b \b')
        }
      } else if (data === '\u0003') { // Ctrl+C
        term.writeln('^C')
        inputBuf = ''
        term.write(pseudoPrompt(cwdRef.current))
      } else if (data === '\u000C') { // Ctrl+L clear
        term.clear()
        term.write(pseudoPrompt(cwdRef.current))
        inputBuf=''
      } else if (data === '\x1b[A') { // up
        if(history.length && histIdx < history.length-1){
          histIdx++
          // clear current line
          term.write('\r\x1b[K')
          term.write(pseudoPrompt(cwdRef.current))
          inputBuf = history[history.length-1-histIdx] ?? ''
          term.write(inputBuf)
        }
      } else if (data === '\x1b[B') { // down
        if(histIdx>0){
          histIdx--
          term.write('\r\x1b[K')
          term.write(pseudoPrompt(cwdRef.current))
          inputBuf = history[history.length-1-histIdx] ?? ''
          term.write(inputBuf)
        } else if(histIdx===0){
          histIdx=-1
          term.write('\r\x1b[K')
          term.write(pseudoPrompt(cwdRef.current))
          inputBuf=''
        }
      } else if (data.charCodeAt(0) < 32) {
        // ignore other control
      } else {
        inputBuf += data
        term.write(data)
      }
    })

    const handleFocus = ()=> setFocusedTerminal(terminalId)
    // focus via element or container mousedown
    const onElFocus = ()=> handleFocus()
    term.element?.addEventListener('focusin', onElFocus)
    // use capture to ensure focus before other handlers
    containerRef.current?.addEventListener('mousedown', handleFocus)

    // Throttled resize via RAF + debounce for persistence avoidance
    let raf = 0
    let lastFit = 0
    const ro = new ResizeObserver(()=>{
      if (raf) cancelAnimationFrame(raf)
      raf = requestAnimationFrame(()=>{
        const now = Date.now()
        if (now - lastFit < 40) return // throttle 25fps
        lastFit = now
        try{ fit.fit() }catch{}
      })
    })
    ro.observe(containerRef.current!)

    // also listen to window resize to refit (covers sidebar collapse)
    const onWinResize = ()=>{
      try{ fit.fit() }catch{}
    }
    window.addEventListener('resize', onWinResize)

    return ()=>{
      onData.dispose()
      term.element?.removeEventListener('focusin', onElFocus)
      containerRef.current?.removeEventListener('mousedown', handleFocus as any)
      window.removeEventListener('resize', onWinResize)
      ro.disconnect()
      if (raf) cancelAnimationFrame(raf)
      term.dispose()
    }
  }, []) // eslint-disable-line

  // update cwd display when changed? also update prompt variable capture - need effect to capture latest cwd for prompt closure
  // We use state but closure captures initial cwd; use ref to keep updated? Quick workaround: term writes prompt with latest cwd via state effect not needed deeply.

  useEffect(()=>{
    if(fitRef.current){
      setTimeout(()=> fitRef.current?.fit(), 50)
    }
  }, [isMaximized, settings.terminalFontSize, settings.terminalLineHeight])

  useEffect(()=>{
    if(termRef.current){
      termRef.current.options.fontFamily = resolveMono(settings.terminalFont)
      termRef.current.options.fontSize = settings.terminalFontSize
      termRef.current.options.lineHeight = settings.terminalLineHeight
      termRef.current.options.letterSpacing = settings.terminalLetterSpacing
      termRef.current.options.cursorStyle = settings.cursorStyle
      termRef.current.options.cursorBlink = settings.cursorBlink
      // live theme update
      const th = getTerminalTheme(settings.theme as any, settings.accent)
      termRef.current.options.theme = { ...th, background: 'transparent' }
      try{ fitRef.current?.fit() }catch{}
    }
  }, [settings.terminalFont, settings.terminalFontSize, settings.terminalLineHeight, settings.terminalLetterSpacing, settings.cursorStyle, settings.cursorBlink, settings.theme, settings.accent])

  if(!t) return null

  return (
    <div
      onMouseDown={()=> setFocusedTerminal(terminalId)}
      style={{
        display:'flex', flexDirection:'column', flex:1, minWidth:180, minHeight:120, width:'100%', background:'var(--terminal-bg)', overflow:'hidden',
        border: isFocused ? '1px solid var(--accent-border)' : '1px solid var(--border-subtle)',
        borderRadius:8, boxShadow: isFocused ? '0 0 0 1px var(--accent-border), 0 2px 8px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.2)',
        transition:'border-color 120ms, box-shadow 120ms',
      }}>
      {/* header - draggable handle */}
      <div
        draggable
        onDragStart={e=>{
          e.dataTransfer.setData('text/plain', terminalId)
          e.dataTransfer.effectAllowed = 'move'
          // set drag image to header itself for cleaner drag
          if(e.currentTarget instanceof HTMLElement){
            // use header as drag image offset
            const rect = e.currentTarget.getBoundingClientRect()
            e.dataTransfer.setDragImage(e.currentTarget, e.clientX - rect.left, e.clientY - rect.top)
          }
        }}
        onMouseEnter={()=> setHeaderHover(true)}
        onMouseLeave={()=> setHeaderHover(false)}
        style={{ height:28, display:'flex', alignItems:'center', gap:6, padding:'0 8px', background: isFocused ? 'var(--surface-hover)' : 'var(--surface)', borderBottom:'1px solid var(--border-subtle)', flexShrink:0, cursor:'grab', userSelect:'none' }}>
        <div style={{ width:7, height:7, borderRadius:'50%', background: t.status==='running' ? 'var(--warning)' : t.status==='exited' ? 'var(--danger)' : 'var(--success)', boxShadow: t.status==='idle' ? '0 0 6px rgba(34,197,94,0.6)' : undefined, flexShrink:0 }}/>
        <div style={{ fontSize:12, fontWeight:600, color: isFocused ? 'var(--text-primary)' : 'var(--text-secondary)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', flex:1, minWidth:0 }}
          title={t.title}
          onDoubleClick={()=>{
            const nv = prompt('Rename terminal', t.title)
            if(nv) renameTerminal(t.id, nv)
          }}>
          {t.title}
        </div>
        <span style={{ fontSize:10, color:'var(--text-muted)', background: isFocused ? 'var(--surface-active)' : 'var(--surface)', border:'1px solid var(--border-subtle)', borderRadius:4, padding:'1px 5px', flexShrink:0, opacity: 0.9 }}>{t.shell}</span>

        {/* hover actions - reveal on hover/focus */}
        <div style={{ display:'flex', alignItems:'center', gap:2, flexShrink:0, opacity: headerHover || isFocused || menuOpen ? 1 : 0.55, transition:'opacity 120ms' }}>
          <button title="Split right (Ctrl+Shift+D)" onClick={(e)=>{ e.stopPropagation(); splitTerminal(t.id, 'horizontal')}} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }} onMouseEnter={e=>e.currentTarget.style.background='var(--surface-hover)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
            <Split size={12} style={{ transform:'rotate(0deg)' }}/>
          </button>
          <button title="Split down" onClick={(e)=>{ e.stopPropagation(); splitTerminal(t.id, 'vertical')}} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }} onMouseEnter={e=>e.currentTarget.style.background='var(--surface-hover)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
            <Split size={12} style={{ transform:'rotate(90deg)' }}/>
          </button>
          <button title="Search (Ctrl+F)" onClick={(e)=>{ e.stopPropagation(); setShowSearch(v=>!v)}} style={{ width:22, height:22, borderRadius:5, background: showSearch ? 'var(--accent-subtle)' : 'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color: showSearch ? 'var(--accent)' : 'var(--text-muted)' }}>
            <SearchIcon size={12}/>
          </button>
          <button title={isMaximized ? 'Restore' : 'Maximize'} onClick={(e)=>{ e.stopPropagation(); toggleMaximize(t.id)}} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }}>
            {isMaximized ? <Minimize2 size={12}/> : <Maximize2 size={12}/>}
          </button>
          <div style={{ position:'relative' }}>
            <button onClick={(e)=>{ e.stopPropagation(); setMenuOpen(v=>!v)}} style={{ width:22, height:22, borderRadius:5, background: menuOpen ? 'var(--surface-hover)' : 'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }}>
              <MoreHorizontal size={12}/>
            </button>
            {menuOpen && (
              <div style={{ position:'absolute', right:0, top:26, width:180, background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:8, boxShadow:'var(--shadow-md)', padding:4, zIndex:20 }} onMouseLeave={()=>setMenuOpen(false)}>
                <button onClick={()=>{ const nv=prompt('Rename', t.title); if(nv) renameTerminal(t.id, nv); setMenuOpen(false)}} style={{ width:'100%', height:26, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12, color:'var(--text-secondary)' }}><Edit3 size={12}/> Rename</button>
                <button onClick={()=>{ duplicateTerminal(t.id); setMenuOpen(false)}} style={{ width:'100%', height:26, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12, color:'var(--text-secondary)' }}><Copy size={12}/> Duplicate</button>
                <button onClick={()=>{ termRef.current?.clear(); setMenuOpen(false)}} style={{ width:'100%', height:26, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12, color:'var(--text-secondary)' }}><Trash2 size={12}/> Clear</button>
                <button onClick={()=>{ termRef.current?.reset(); setMenuOpen(false)}} style={{ width:'100%', height:26, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12, color:'var(--text-secondary)' }}><RotateCw size={12}/> Restart</button>
                <div style={{ height:1, background:'var(--border-subtle)', margin:'4px 0' }}/>
                <button onClick={()=>{ closeTerminal(t.id); setMenuOpen(false)}} style={{ width:'100%', height:26, borderRadius:6, background:'transparent', border:'none', display:'flex', alignItems:'center', gap:8, padding:'0 8px', cursor:'pointer', fontSize:12, color:'var(--danger)' }}><X size={12}/> Close</button>
              </div>
            )}
          </div>
          <button onClick={(e)=>{ e.stopPropagation(); closeTerminal(t.id)}} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }} onMouseEnter={e=>{e.currentTarget.style.background='rgba(239,68,68,0.12)'; e.currentTarget.style.color='var(--danger)'}} onMouseLeave={e=>{e.currentTarget.style.background='transparent'; e.currentTarget.style.color='var(--text-muted)'}}>
            <X size={12}/>
          </button>
        </div>
      </div>

      {/* search bar */}
      {showSearch && (
        <div style={{ height:32, display:'flex', alignItems:'center', gap:6, padding:'0 8px', background:'var(--surface)', borderBottom:'1px solid var(--border-subtle)', flexShrink:0 }}>
          <SearchIcon size={12} style={{ color:'var(--text-muted)' }}/>
          <input autoFocus value={searchVal} onChange={e=>{
            setSearchVal(e.target.value)
            if(searchRef.current && e.target.value) searchRef.current.findNext(e.target.value)
          }} onKeyDown={e=>{
            if(e.key==='Enter'){
              if(e.shiftKey) searchRef.current?.findPrevious(searchVal)
              else searchRef.current?.findNext(searchVal)
            }
            if(e.key==='Escape') setShowSearch(false)
          }} placeholder="Search…" style={{ flex:1, height:22, borderRadius:5, border:'1px solid var(--border)', background:'var(--bg-elevated)', color:'var(--text-primary)', padding:'0 8px', fontSize:12, outline:'none' }}/>
          <button onClick={()=> searchRef.current?.findPrevious(searchVal)} style={{ fontSize:11, padding:'2px 6px', borderRadius:5, border:'1px solid var(--border)', background:'var(--surface)', color:'var(--text-secondary)', cursor:'pointer' }}>Prev</button>
          <button onClick={()=> searchRef.current?.findNext(searchVal)} style={{ fontSize:11, padding:'2px 6px', borderRadius:5, border:'1px solid var(--accent)', background:'var(--accent)', color:'white', cursor:'pointer' }}>Next</button>
          <button onClick={()=>setShowSearch(false)} style={{ width:22, height:22, borderRadius:5, background:'transparent', border:'none', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-muted)' }}><X size={12}/></button>
        </div>
      )}

      {/* terminal */}
      <div ref={containerRef} style={{ flex:1, minHeight:0, background:'var(--terminal-bg)', opacity: settings.opacity, padding:0, position:'relative' }}/>

      {/* minimal footer - only show when hover/focus to save space, but keep status dot always visible via header dot; footer shows cwd subtly */}
      <div style={{ height:14, display:'flex', alignItems:'center', gap:6, padding:'0 8px', background:'var(--surface)', borderTop:'1px solid var(--border-subtle)', fontSize:9.5, color:'var(--text-muted)', flexShrink:0, opacity: isFocused ? 1 : 0.7 }}>
        <span style={{ whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', flex:1, minWidth:0, fontFamily:'var(--font-mono)', fontSize:10 }}>{cwd || t.cwd}</span>
        <span style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0, fontSize:9.5 }}>
          <span style={{ width:4, height:4, borderRadius:'50%', background: t.status==='running' ? 'var(--warning)' : t.status==='exited' ? 'var(--danger)' : 'var(--success)' }}/>
          {t.status}
        </span>
      </div>
    </div>
  )
}
