import { useMemo, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { X, Palette, Terminal, Keyboard, Box, Sliders, Wrench, Search, Sparkles } from 'lucide-react'
import { Select } from './ui/Select'
import { Slider } from './ui/Slider'
import { Switch } from './ui/Switch'
import { getTerminalTheme } from '../utils/terminalThemes'

const nav = [
  { id:'appearance', label:'Appearance', icon:Palette },
  { id:'terminal', label:'Terminal', icon:Terminal },
  { id:'workspace', label:'Workspace', icon:Box },
  { id:'shell', label:'Shell & Profiles', icon:Wrench },
  { id:'keyboard', label:'Keyboard', icon:Keyboard },
  { id:'behavior', label:'Behavior', icon:Sliders },
]

export function SettingsModal() {
  const { settingsOpen, setSettingsOpen, settings, updateSettings } = useAppStore()
  const [tab, setTab] = useState('appearance')
  const [search, setSearch] = useState('')

  const filteredNav = useMemo(()=> {
    if(!search) return nav
    const q=search.toLowerCase()
    return nav.filter(n=> n.label.toLowerCase().includes(q))
  }, [search])

  if(!settingsOpen) return null

  // helper to check search matches setting labels
  const show = (label:string)=> !search || label.toLowerCase().includes(search.toLowerCase()) || label.toLowerCase().split(/\s+/).some(w=> search.toLowerCase().includes(w))

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.48)', backdropFilter:'blur(8px) saturate(1.1)', display:'grid', placeItems:'center', zIndex:1000, padding:20 }} onClick={()=>setSettingsOpen(false)}>
      <div onClick={e=>e.stopPropagation()} style={{ width:900, maxWidth:'96vw', height:620, maxHeight:'90vh', background:'var(--bg-elevated)', border:'1px solid var(--border)', borderRadius:14, boxShadow:'var(--shadow-lg)', display:'flex', overflow:'hidden', animation:'settingsIn 180ms var(--ease-out)' }}>
        {/* nav — L1 */}
        <div style={{ width:220, background:'var(--sidebar-bg)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', flexShrink:0 }}>
          <div style={{ height:52, display:'flex', alignItems:'center', gap:10, padding:'0 16px', borderBottom:'1px solid var(--border-subtle)', flexShrink:0 }}>
            <div style={{ width:22, height:22, borderRadius:6, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', color:'var(--text-secondary)' }}><Sparkles size={12}/></div>
            <div style={{ fontSize:12.5, fontWeight:700, letterSpacing:-0.2, color:'var(--text-primary)' }}>Settings</div>
            <div style={{ marginLeft:'auto', fontSize:10, fontWeight:600, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:999, padding:'2px 7px', letterSpacing:0.3 }}>v2.4.1</div>
          </div>
          <div style={{ padding:10, display:'flex', flexDirection:'column', gap:3, flex:1, overflowY:'auto' }} className="no-scrollbar">
            {filteredNav.map(n=>(
              <button key={n.id} onClick={()=>setTab(n.id)} style={{
                height:30, borderRadius:7, background: tab===n.id ? 'var(--surface-active)' : 'transparent',
                border: tab===n.id ? '1px solid var(--border)' : '1px solid transparent',
                display:'flex', alignItems:'center', gap:9, padding:'0 10px', cursor:'pointer',
                color: tab===n.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize:12.5, fontWeight: tab===n.id ? 600 : 500, textAlign:'left', transition:'background 120ms, color 120ms'
              }}>
                <n.icon size={14} style={{ opacity: tab===n.id ? 1 : 0.8 }}/> {n.label}
              </button>
            ))}
            {filteredNav.length===0 && <div style={{ padding:'12px 8px', fontSize:11.5, color:'var(--text-muted)' }}>No results for “{search}”</div>}
          </div>
          <div style={{ padding:12, borderTop:'1px solid var(--border-subtle)', fontSize:11, color:'var(--text-muted)', lineHeight:1.5 }}>
            Search with <span style={{ fontFamily:'var(--font-mono)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:4, padding:'1px 5px', fontSize:10 }}>⌘K</span> · Changes save instantly
          </div>
        </div>

        {/* content shell — only this scrolls */}
        <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0, background:'var(--bg)' }}>
          <div style={{ height:52, display:'flex', alignItems:'center', gap:10, padding:'0 16px', borderBottom:'1px solid var(--border)', flexShrink:0, background:'var(--topbar-bg)' }}>
            <div style={{ position:'relative', flex:1, maxWidth:360 }}>
              <Search size={14} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)' }}/>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search settings…" style={{ width:'100%', height:30, borderRadius:8, border:'1px solid var(--border)', background:'var(--surface-control)', color:'var(--text-primary)', paddingLeft:30, paddingRight:10, fontSize:12.5, outline:'none', fontWeight:400 }} onFocus={e=>e.currentTarget.style.borderColor='var(--accent-border)'} onBlur={e=>e.currentTarget.style.borderColor='var(--border)'}/>
            </div>
            <button onClick={()=>setSettingsOpen(false)} aria-label="Close settings" style={{ width:30, height:30, borderRadius:8, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', cursor:'pointer', color:'var(--text-secondary)', marginLeft:'auto', transition:'background 120ms' }} onMouseEnter={e=>e.currentTarget.style.background='var(--surface-hover)'} onMouseLeave={e=>e.currentTarget.style.background='var(--surface)'}>
              <X size={14}/>
            </button>
          </div>

          <div style={{ flex:1, overflowY:'auto', overflowX:'hidden', padding:'22px 24px 24px', display:'flex', flexDirection:'column', gap:22, scrollBehavior:'smooth', overscrollBehavior:'contain' }} className="scroll-smooth">
            {tab==='appearance' && (
              <>
                <Section title="Theme" desc="Graphite is refined and calm — the default for long sessions.">
                  <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(132px,1fr))', gap:10 }}>
                    {[
                      { id:'midnight', label:'Midnight', bg:'#0B0D10', fg:'#E6E8EE' },
                      { id:'carbon', label:'Carbon', bg:'#0F1114', fg:'#D1D5DB' },
                      { id:'graphite', label:'Graphite', bg:'#111113', fg:'#E2E2E6' },
                      { id:'dracula', label:'Dracula', bg:'#1C1C38', fg:'#E0E0F0' },
                      { id:'tokyo', label:'Tokyo Night', bg:'#151C34', fg:'#C8D3E8' },
                      { id:'nord', label:'Nord', bg:'#1B242E', fg:'#D8DEE9' },
                      { id:'githubDark', label:'GitHub Dark', bg:'#0A0E14', fg:'#E6EDF3' },
                      { id:'light', label:'Light', bg:'#F7F8F9', fg:'#0B0E14' },
                    ].map(th=>(
                      <button key={th.id} onClick={()=>updateSettings({ theme: th.id as any })} style={{
                        height:68, borderRadius:10, background: th.bg, border: settings.theme===th.id ? '2px solid var(--accent)' : '1px solid var(--border)',
                        display:'flex', flexDirection:'column', alignItems:'flex-start', justifyContent:'flex-end', padding:10, cursor:'pointer', position:'relative', overflow:'hidden',
                        boxShadow: settings.theme===th.id ? '0 0 0 3px var(--accent-subtle)' : 'none', transition:'border-color 120ms, box-shadow 120ms'
                      }}>
                        <div style={{ position:'absolute', top:8, right:8, width:22, height:14, borderRadius:6, background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.12)', display:'flex', gap:3, padding:3 }}>
                          <span style={{ flex:1, borderRadius:2, background: th.id==='light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.7)' }}/>
                          <span style={{ flex:1, borderRadius:2, background: th.id==='light' ? '#0B0D10' : 'rgba(255,255,255,0.12)' }}/>
                        </div>
                        <span style={{ fontSize:12, fontWeight:600, color: th.fg, letterSpacing:-0.1, position:'relative', textShadow: th.id==='light' ? 'none' : '0 1px 2px rgba(0,0,0,0.4)' }}>{th.label}</span>
                        <span style={{ fontSize:10, color: th.id==='light' ? '#5A5E6B' : 'rgba(255,255,255,0.55)', position:'relative' }}>{th.id}</span>
                        {settings.theme===th.id && <span style={{ position:'absolute', top:8, left:8, width:6, height:6, borderRadius:'50%', background:'var(--accent)', boxShadow:'0 0 8px var(--accent)' }}/>}
                      </button>
                    ))}
                  </div>
                </Section>

                <Section title="Accent" desc="Used for focus, active terminal, selection and primary actions.">
                  <div style={{ display:'flex', gap:9, flexWrap:'wrap', alignItems:'center' }}>
                    {['#7C5CFC','#8155E0','#6FA8FF','#4CAE82','#D9A25B','#E06363','#E07AD1','#22A3A3'].map(c=>(
                      <button key={c} onClick={()=>updateSettings({ accent:c })} aria-label={`Accent ${c}`} style={{
                        width:28, height:28, borderRadius:'50%', background:c, cursor:'pointer',
                        border: settings.accent===c ? '3px solid white' : '1px solid rgba(255,255,255,0.18)',
                        boxShadow: settings.accent===c ? `0 0 0 2px ${c}, 0 2px 8px rgba(0,0,0,0.3)` : '0 1px 3px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(255,255,255,0.08)',
                        outline: settings.accent===c ? '2px solid var(--border-strong)' : 'none', outlineOffset:1
                      }}/>
                    ))}
                    <div style={{ display:'flex', alignItems:'center', gap:8, marginLeft:4, background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'4px 8px' }}>
                      <input type="color" value={settings.accent} onChange={e=>updateSettings({ accent: e.target.value })} style={{ width:20, height:20, borderRadius:5, border:'none', padding:0, cursor:'pointer', background:'transparent' }}/>
                      <span style={{ fontSize:11.5, fontFamily:'var(--font-mono)', color:'var(--text-secondary)', letterSpacing:0.2 }}>{settings.accent}</span>
                    </div>
                  </div>
                </Section>

                <Section title="Density" desc="Spacing and control sizing.">
                  <div style={{ display:'flex', gap:8, maxWidth:360 }}>
                    {(['compact','comfortable','spacious'] as const).map(d=>(
                      <button key={d} onClick={()=>updateSettings({ density: d })} style={{
                        flex:1, height:34, borderRadius:8, background: settings.density===d ? 'var(--accent)' : 'var(--surface-control)',
                        color: settings.density===d ? 'white' : 'var(--text-secondary)',
                        border: settings.density===d ? '1px solid var(--accent)' : '1px solid var(--border)',
                        fontSize:12.5, fontWeight:600, cursor:'pointer', textTransform:'capitalize', transition:'background 120ms, color 120ms'
                      }}>{d}</button>
                    ))}
                  </div>
                </Section>

                <Section title="Interface Font" desc="System uses the native Apple stack for the most crisp rendering.">
                  <div style={{ maxWidth:360 }}>
                    <Select value={settings.uiFont} onChange={v=>updateSettings({ uiFont: v as any })} width={340} options={[
                      { value:'System', label:'System', desc:'SF Pro · Apple' },
                      { value:'Inter', label:'Inter', desc:'Geometric' },
                      { value:'Geist', label:'Geist', desc:'Vercel' },
                    ]} />
                    <div style={{ marginTop:8, fontSize:11, color:'var(--text-muted)', lineHeight:1.5 }}>Tip: <span style={{ color:'var(--text-secondary)', fontWeight:500 }}>Geist</span> pairs with <span style={{ fontFamily:'var(--font-mono)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:4, padding:'1px 4px' }}>Geist Mono</span> for a unified feel.</div>
                  </div>
                </Section>
              </>
            )}

            {tab==='terminal' && (
              <>
                <Section title="Typography" desc="Terminal rendering — crisp, readable, and cohesive with the interface.">
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, maxWidth:700 }}>
                    <Field label="Family">
                      <Select value={settings.terminalFont} onChange={v=>updateSettings({ terminalFont: v as any })} width={320} options={[
                        { value:'SF Mono', label:'SF Mono', desc:'System' },
                        { value:'Geist Mono', label:'Geist Mono', desc:'Pairs with Geist' },
                        { value:'Cascadia Code', label:'Cascadia Code' },
                        { value:'JetBrains Mono', label:'JetBrains Mono' },
                        { value:'IBM Plex Mono', label:'IBM Plex Mono' },
                      ]} />
                    </Field>
                    <Field label="Cursor">
                      <Select value={settings.cursorStyle} onChange={v=>updateSettings({ cursorStyle: v as any })} width={160} options={[
                        { value:'block', label:'Block' }, { value:'bar', label:'Bar' }, { value:'underline', label:'Underline' }
                      ]} />
                    </Field>
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:18, maxWidth:700, marginTop:16 }}>
                    <Slider label="Size" value={settings.terminalFontSize} min={10} max={20} step={1} unit="px" width={320} onChange={v=>updateSettings({ terminalFontSize: v })} />
                    <Slider label="Line Height" value={settings.terminalLineHeight} min={1} max={1.9} step={0.05} width={320} onChange={v=>updateSettings({ terminalLineHeight: parseFloat(v.toFixed(2)) })} />
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:18, maxWidth:700, marginTop:6 }}>
                    <Slider label="Letter Spacing" value={settings.terminalLetterSpacing} min={0} max={1.5} step={0.1} unit="px" width={320} onChange={v=>updateSettings({ terminalLetterSpacing: parseFloat(v.toFixed(1)) })} />
                    <Slider label="Padding" value={settings.terminalPadding} min={8} max={24} step={1} unit="px" width={320} onChange={v=>updateSettings({ terminalPadding: v })} />
                  </div>
                  <div style={{ marginTop:12, maxWidth:340 }}>
                    <Switch checked={settings.cursorBlink} onChange={v=>updateSettings({ cursorBlink: v })} label="Cursor blink" desc="Subtle blink for focused terminal" />
                  </div>
                </Section>

                <Section title="Rendering" desc="Scrollback and appearance.">
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:18, maxWidth:700 }}>
                    <Slider label="Scrollback" value={settings.scrollback} min={1000} max={10000} step={500} width={320} onChange={v=>updateSettings({ scrollback: v })} />
                    <Slider label="Opacity" value={settings.opacity} min={0.6} max={1} step={0.05} width={320} onChange={v=>updateSettings({ opacity: parseFloat(v.toFixed(2)) })} />
                  </div>
                </Section>

                <TerminalPreview settings={settings} />
              </>
            )}

            {tab==='keyboard' && (
              <Section title="Keyboard" desc="Keyboard-first workflow — all actions work without a mouse.">
                <div style={{ display:'flex', flexDirection:'column', gap:7, maxWidth:640 }}>
                  {[
                    ['New Terminal','Ctrl + Shift + T'],
                    ['Close Terminal','Ctrl + Shift + W'],
                    ['Split Right','Ctrl + Shift + D'],
                    ['Split Down','Ctrl + Shift + E'],
                    ['Command Palette','Ctrl + K'],
                    ['Settings','Ctrl + ,'],
                    ['Search Terminal','Ctrl + F'],
                    ['Toggle Sidebar','Ctrl + B'],
                  ].filter(([l])=> show(l)).map(([label, keys])=>(
                    <div key={label} style={{ height:36, display:'flex', alignItems:'center', justifyContent:'space-between', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:8, padding:'0 12px' }}>
                      <span style={{ fontSize:12.5, color:'var(--text-primary)', fontWeight:500, letterSpacing:-0.1 }}>{label}</span>
                      <span style={{ fontSize:11, fontFamily:'var(--font-mono)', background:'var(--bg-elevated)', border:'1px solid var(--border)', borderBottomWidth:2, borderRadius:6, padding:'4px 7px', color:'var(--text-secondary)', fontWeight:500 }}>{keys}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop:12, fontSize:11, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border-subtle)', borderRadius:8, padding:10, maxWidth:640 }}>
                  Shortcuts are global where possible. Terminal input is prioritized — `Ctrl+C` always reaches the shell.
                </div>
              </Section>
            )}

            {tab==='shell' && (
              <Section title="Shell & Profiles" desc="PowerShell, WSL, Git Bash, and custom executables.">
                <div style={{ display:'flex', flexDirection:'column', gap:8, maxWidth:640 }}>
                  {settings.shellProfiles.map(p=>(
                    <div key={p.id} style={{ display:'flex', alignItems:'center', gap:10, background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'11px 12px' }}>
                      <div style={{ width:28, height:28, borderRadius:7, background:'var(--surface-active)', border:'1px solid var(--border)', display:'grid', placeItems:'center', color:'var(--text-secondary)', fontSize:11, fontWeight:700, flexShrink:0 }}>{p.type[0].toUpperCase()}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:12.5, fontWeight:600, color:'var(--text-primary)', letterSpacing:-0.1 }}>{p.label}</div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.executable} {p.args||''}</div>
                      </div>
                      <span style={{ fontSize:11, fontWeight:600, color: settings.defaultShell===p.type ? 'white' : 'var(--text-muted)', border:'1px solid var(--border)', borderRadius:999, padding:'3px 9px', background: settings.defaultShell===p.type ? 'var(--accent)' : 'transparent', flexShrink:0 }}>{settings.defaultShell===p.type ? 'Default' : p.type}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop:14, maxWidth:340 }}>
                  <Field label="Default shell">
                    <Select value={settings.defaultShell} onChange={v=>updateSettings({ defaultShell: v as any })} width={340} options={[
                      { value:'powershell', label:'Windows PowerShell' },
                      { value:'pwsh', label:'PowerShell 7' },
                      { value:'cmd', label:'Command Prompt' },
                      { value:'bash', label:'Git Bash' },
                      { value:'wsl', label:'WSL Ubuntu' },
                      { value:'zsh', label:'zsh' },
                      { value:'fish', label:'fish' },
                    ]} />
                  </Field>
                </div>
              </Section>
            )}

            {tab==='behavior' && (
              <Section title="Behavior" desc="General workspace preferences.">
                <div style={{ display:'flex', flexDirection:'column', gap:10, maxWidth:640 }}>
                  <Row><Switch checked={settings.copyOnSelect} onChange={v=>updateSettings({ copyOnSelect: v })} label="Copy on select" desc="Automatically copy when selecting terminal text" /></Row>
                  <Row><Switch checked={settings.confirmClose} onChange={v=>updateSettings({ confirmClose: v })} label="Confirm before closing" desc="Warn when a process is running" /></Row>
                  <Row><Switch checked={settings.restoreLayout} onChange={v=>updateSettings({ restoreLayout: v })} label="Restore layout" desc="Reopen terminals where you left them" /></Row>
                  <Row><Switch checked={settings.showGitStatus} onChange={v=>updateSettings({ showGitStatus: v })} label="Show Git status" desc="Branch and dirty indicator in header" /></Row>
                </div>
              </Section>
            )}

            {tab==='workspace' && (
              <Section title="Workspace" desc="Per-workspace overrides — App → Workspace → Terminal inheritance.">
                <div style={{ background:'var(--surface)', border:'1px dashed var(--border)', borderRadius:10, padding:18, textAlign:'center', color:'var(--text-muted)', fontSize:12.5, lineHeight:1.6, maxWidth:640 }}>
                  Workspace-specific shell, theme and environment overrides will appear here.<br/>
                  <span style={{ fontFamily:'var(--font-mono)', background:'var(--surface-active)', border:'1px solid var(--border)', borderRadius:6, padding:'3px 7px', fontSize:11, color:'var(--text-secondary)' }}>App → Workspace → Terminal</span>
                </div>
              </Section>
            )}
          </div>
        </div>
      </div>
      <style>{`@keyframes settingsIn { from { opacity:0; transform: translateY(6px) scale(0.99); } to { opacity:1; transform:none; } }`}</style>
    </div>
  )
}

function Section({ title, desc, children }: { title:string; desc?:string; children: React.ReactNode }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ }}>
        <div style={{ fontSize:12.5, fontWeight:700, color:'var(--text-primary)', letterSpacing:-0.15, lineHeight:'14px' }}>{title}</div>
        {desc && <div style={{ fontSize:11.5, color:'var(--text-muted)', marginTop:4, lineHeight:1.5 }}>{desc}</div>}
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>{children}</div>
      <div style={{ height:1, background:'var(--border-subtle)', marginTop:2 }}/>
    </div>
  )
}
function Field({ label, children }: { label:string; children: React.ReactNode }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
      <div style={{ fontSize:11, fontWeight:600, color:'var(--text-muted)', letterSpacing:0.25, textTransform:'uppercase' }}>{label}</div>
      <div>{children}</div>
    </div>
  )
}
function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'12px 14px' }}>{children}</div>
}

function TerminalPreview({ settings }: { settings:any }) {
  const th = getTerminalTheme(settings.theme, settings.accent)
  return (
    <div style={{ background:'var(--terminal-bg)', border:'1px solid var(--border)', borderRadius:10, overflow:'hidden', maxWidth:700 }}>
      <div style={{ height:28, display:'flex', alignItems:'center', gap:8, padding:'0 10px', background:'var(--surface)', borderBottom:'1px solid var(--border-subtle)' }}>
        <span style={{ width:7, height:7, borderRadius:'50%', background:'var(--success)' }}/><span style={{ fontSize:11.5, fontWeight:600, color:'var(--text-primary)' }}>Preview</span>
        <span style={{ marginLeft:'auto', fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)', background:'var(--surface-active)', border:'1px solid var(--border)', borderRadius:4, padding:'1px 5px' }}>{settings.terminalFont} · {settings.terminalFontSize}px</span>
      </div>
      <div style={{
        padding: settings.terminalPadding, fontFamily: settings.terminalFont === 'SF Mono' ? '"SFMono-Regular", "SF Mono", monospace' : settings.terminalFont,
        fontSize: settings.terminalFontSize, lineHeight: settings.terminalLineHeight, letterSpacing: settings.terminalLetterSpacing, color: th.foreground, background: th.background,
      }}>
        <div><span style={{ color: th.green }}>✔</span> <span style={{ color: th.brightWhite, fontWeight:600 }}>my-react-app</span> <span style={{ color: th.brightBlack }}>(main ●)</span> <span style={{ color: th.yellow }}>❯</span> <span style={{ color: th.cyan }}>npm run dev</span></div>
        <div style={{ color: th.brightBlack, fontSize:11.5 }}>  vite v5.4.2  ready in 340 ms</div>
        <div><span style={{ color: th.blue }}>➜</span> <span style={{ color: th.white }}>Local:</span> <span style={{ color: th.cyan, textDecoration:'underline' }}>http://localhost:5173/</span> <span style={{ color: th.brightBlack }}>— watch mode</span></div>
        <div style={{ marginTop:10, display:'flex', gap:8, flexWrap:'wrap' }}>
          {[
            { bg: th.red, fg:'white', label:'error' },
            { bg: th.green, fg:'black', label:'success' },
            { bg: th.yellow, fg:'black', label:'warning' },
            { bg: th.blue, fg:'white', label:'info' },
            { bg: th.magenta, fg:'white', label:'magenta' },
            { bg: th.cyan, fg:'black', label:'cyan' },
          ].map(c=> <span key={c.label} style={{ fontSize:10, fontWeight:600, background:c.bg, color:c.fg, borderRadius:4, padding:'2px 6px' }}>{c.label}</span>)}
        </div>
        <div style={{ marginTop:8, color: th.foreground, opacity: settings.opacity }}><span style={{ color: th.cyan }}>~/projects/my-app</span> <span style={{ color: th.brightBlack }}>(main ●)</span> <span style={{ color: th.green }}>❯</span> <span style={{ background: th.selectionBackground, color: th.foreground }}>█</span></div>
      </div>
    </div>
  )
}
