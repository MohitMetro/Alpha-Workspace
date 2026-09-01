import type { LayoutNode } from '../types'
import { TerminalPane } from './TerminalPane'
import { useAppStore } from '../store/useAppStore'
import { useState, useRef } from 'react'

function SplitHandle({ direction, onChange, initialRatio }: { direction:'horizontal'|'vertical', initialRatio:number, onChange:(ratio:number)=>void }) {
  const [dragging, setDragging] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={ref}
      onMouseDown={e=>{
        e.preventDefault()
        setDragging(true)
        const start = direction==='horizontal' ? e.clientX : e.clientY
        const parent = ref.current?.parentElement
        if(!parent) return
        const rect = parent.getBoundingClientRect()
        const size = direction==='horizontal' ? rect.width : rect.height
        const base = initialRatio
        const onMove = (ev:MouseEvent)=>{
          const cur = direction==='horizontal' ? ev.clientX : ev.clientY
          const delta = cur - start
          const newRatio = base + delta / size
          onChange(Math.max(0.15, Math.min(0.85, newRatio)))
        }
        const onUp = ()=>{
          setDragging(false)
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }}
      style={{
        background: dragging ? 'var(--accent)' : 'transparent',
        cursor: direction==='horizontal' ? 'col-resize' : 'row-resize',
        flexShrink:0,
        position:'relative',
        zIndex:5,
        ...(direction==='horizontal' ? { width:6, margin:'0 -3px' } : { height:6, margin:'-3px 0' })
      }}
      onMouseEnter={e=>{
        if(!dragging) (e.currentTarget as HTMLDivElement).style.background='var(--border-strong)'
      }}
      onMouseLeave={e=>{
        if(!dragging) (e.currentTarget as HTMLDivElement).style.background='transparent'
      }}
    >
      <div style={{
        position:'absolute', inset: direction==='horizontal' ? '0 2px 0 2px' : '2px 0 2px 0',
        background: dragging ? 'var(--accent)' : 'var(--border-subtle)',
        borderRadius:2,
        opacity: dragging ? 1 : 1,
      }}/>
    </div>
  )
}

function LayoutNodeView({ node, path, workspaceId }: { node: LayoutNode, path: number[], workspaceId: string }) {
  const { maximizedTerminalId, moveTerminal } = useAppStore()
  const [dragOver, setDragOver] = useState<null | 'left'|'right'|'top'|'bottom'|'center'>(null)

  if (node.type==='leaf') {
    const isMaximizedLeaf = maximizedTerminalId===node.terminalId
    // if maximized, hide other leaves via parent - but handle at leaf level: if maximized exists and this isn't it, return null
    if (maximizedTerminalId && !isMaximizedLeaf) return null
    return (
      <div style={{ flex:1, minWidth:0, minHeight:0, display:'flex', position:'relative', overflow:'hidden' }}
        onDragOver={e=>{
          e.preventDefault()
          const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
          const x = e.clientX - rect.left
          const y = e.clientY - rect.top
          const w = rect.width, h=rect.height
          const edge = 60
          if (x < edge) setDragOver('left')
          else if (x > w-edge) setDragOver('right')
          else if (y < edge) setDragOver('top')
          else if (y > h-edge) setDragOver('bottom')
          else setDragOver('center')
        }}
        onDragLeave={()=> setDragOver(null)}
        onDrop={e=>{
          e.preventDefault()
          const draggedId = e.dataTransfer.getData('text/plain')
          if(draggedId && draggedId!==node.terminalId && dragOver){
            moveTerminal(draggedId, node.terminalId, dragOver)
          }
          setDragOver(null)
        }}
      >
        <div style={{ flex:1, minWidth:0, minHeight:0, display:'flex', overflow:'hidden', width:'100%' }}>
          <TerminalPane terminalId={node.terminalId}/>
        </div>
        {/* drop indicators */}
        {dragOver && (
          <div style={{ position:'absolute', inset:0, background: 'rgba(124,92,252,0.08)', border:'1px dashed var(--accent)', borderRadius:8, pointerEvents:'none', display:'grid', placeItems:'center' }}>
            <div style={{ background:'var(--accent)', color:'white', fontSize:11, fontWeight:600, padding:'4px 10px', borderRadius:999, boxShadow:'var(--shadow-md)' }}>
              Drop {dragOver}
            </div>
          </div>
        )}
      </div>
    )
  }

  const isHoriz = node.direction==='horizontal'
  const maximized = maximizedTerminalId
  // if maximized, we still need to ensure path leads to maximized leaf, otherwise hide
  // Instead we can check if subtree contains maximized id, if not and maximized exists, hide.
  // For simplicity, let leaf handle hiding - split will still render but one side will be null, resulting in single pane filling.

  return (
    <div style={{ display:'flex', flex:1, flexDirection: isHoriz ? 'row' : 'column', minWidth:0, minHeight:0, gap:0, overflow:'hidden' }}>
      <div style={{ display:'flex', flexGrow: node.ratio, flexShrink:1, flexBasis:0, minWidth:0, minHeight:0, overflow:'hidden' }}>
        <LayoutNodeView node={node.first} path={[...path,0]} workspaceId={workspaceId}/>
      </div>
      <SplitHandle direction={node.direction} initialRatio={node.ratio} onChange={r=>{
        useAppStore.getState().setLayoutRatio(workspaceId, path, r)
      }}/>
      <div style={{ display:'flex', flexGrow: 1-node.ratio, flexShrink:1, flexBasis:0, minWidth:0, minHeight:0, overflow:'hidden' }}>
        <LayoutNodeView node={node.second} path={[...path,1]} workspaceId={workspaceId}/>
      </div>
    </div>
  )
}

export function LayoutRenderer({ workspaceId, layout }: { workspaceId: string, layout: LayoutNode | null }) {
  const { createTerminal, maximizedTerminalId, toggleMaximize } = useAppStore()
  if (!layout) {
    return (
      <div style={{ flex:1, display:'grid', placeItems:'center', background:'var(--bg)', padding:24 }}>
        <div style={{ textAlign:'center', maxWidth:360 }}>
          <div style={{ width:56, height:56, borderRadius:14, background:'var(--surface)', border:'1px solid var(--border)', display:'grid', placeItems:'center', margin:'0 auto 16px', color:'var(--text-muted)' }}>
            <span style={{ fontSize:20 }}>◇</span>
          </div>
          <div style={{ fontSize:15, fontWeight:600, color:'var(--text-primary)', marginBottom:6 }}>No terminals yet</div>
          <div style={{ fontSize:12.5, color:'var(--text-muted)', lineHeight:1.5, marginBottom:16 }}>Create your first terminal to start working. It will open in <span style={{ color:'var(--text-secondary)', fontFamily:'var(--font-mono)', fontSize:11, background:'var(--surface)', border:'1px solid var(--border)', borderRadius:4, padding:'1px 5px' }}>{useAppStore.getState().workspaces.find(w=>w.id===workspaceId)?.path}</span></div>
          <button onClick={()=>createTerminal(workspaceId)} style={{ height:32, borderRadius:8, background:'var(--accent)', color:'white', border:'none', padding:'0 16px', fontSize:12.5, fontWeight:600, cursor:'pointer' }}>+ New Terminal</button>
          <div style={{ marginTop:18, display:'flex', gap:8, justifyContent:'center' }}>
            {['npm run dev','git status','docker compose up'].map(s=>(
              <span key={s} style={{ fontSize:11, color:'var(--text-muted)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:999, padding:'4px 8px', fontFamily:'var(--font-mono)' }}>{s}</span>
            ))}
          </div>
        </div>
      </div>
    )
  }
  // Maximized: fill entire workspace with single terminal, no extra bar — restore via header button
  if (maximizedTerminalId) {
    const collect = (n:LayoutNode):string[]=> n.type==='leaf' ? [n.terminalId] : [...collect(n.first), ...collect(n.second)]
    const ids = collect(layout)
    if (ids.includes(maximizedTerminalId)) {
      return (
        <div style={{ flex:1, display:'flex', minHeight:0, background:'var(--bg)', padding:6, overflow:'hidden' }}>
          <TerminalPane terminalId={maximizedTerminalId} />
        </div>
      )
    }
  }

  return (
    <div style={{ flex:1, display:'flex', minHeight:0, background:'var(--bg)', padding:8, gap:0, overflow:'hidden' }}>
      <LayoutNodeView node={layout} path={[]} workspaceId={workspaceId}/>
    </div>
  )
}
