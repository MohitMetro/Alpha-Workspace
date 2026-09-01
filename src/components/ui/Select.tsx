import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Check } from 'lucide-react'

export interface SelectOption { value: string; label: string; desc?: string }

export function Select({ value, options, onChange, placeholder, width=280 }: { value: string; options: SelectOption[]; onChange:(v:string)=>void; placeholder?:string; width?: number }) {
  const [open, setOpen] = useState(false)
  const [focusedIdx, setFocusedIdx] = useState(() => options.findIndex(o=>o.value===value))
  const btnRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const selected = options.find(o=>o.value===value)

  useEffect(()=>{
    if(open){
      const idx = options.findIndex(o=>o.value===value)
      setFocusedIdx(idx>=0?idx:0)
    }
  }, [open, value, options])

  useEffect(()=>{
    if(!open) return
    const onDown=(e:MouseEvent)=>{
      const t=e.target as HTMLElement
      if(!btnRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false)
    }
    const onKey=(e:KeyboardEvent)=>{
      if(!open) return
      if(e.key==='Escape'){ setOpen(false); btnRef.current?.focus() }
      if(e.key==='ArrowDown'){ e.preventDefault(); setFocusedIdx(i=> Math.min(options.length-1, i+1)) }
      if(e.key==='ArrowUp'){ e.preventDefault(); setFocusedIdx(i=> Math.max(0, i-1)) }
      if(e.key==='Enter'){ e.preventDefault(); if(focusedIdx>=0) { onChange(options[focusedIdx].value); setOpen(false) } }
      if(e.key==='Home') setFocusedIdx(0)
      if(e.key==='End') setFocusedIdx(options.length-1)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return ()=>{ window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open, focusedIdx, options, onChange])

  useEffect(()=>{
    if(open && listRef.current){
      const el = listRef.current.querySelector(`[data-idx="${focusedIdx}"]`) as HTMLElement
      el?.scrollIntoView({ block:'nearest' })
    }
  }, [focusedIdx, open])

  return (
    <div style={{ position:'relative', width, maxWidth:'100%' }}>
      <button
        ref={btnRef}
        onClick={()=>setOpen(v=>!v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          width:'100%', height:32, borderRadius:8, background:'var(--surface-control)', border: open ? '1px solid var(--accent-border)' : '1px solid var(--border)',
          display:'flex', alignItems:'center', gap:8, padding:'0 10px 0 12px', cursor:'pointer',
          color:'var(--text-primary)', fontSize:12.5, fontWeight:500, textAlign:'left', outline:'none',
          boxShadow: open ? '0 0 0 3px var(--accent-subtle)' : 'none',
          transition:'border-color 120ms, box-shadow 120ms, background 120ms',
        }}>
        <span style={{ flex:1, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
          {selected?.label ?? placeholder ?? 'Select…'}
        </span>
        <ChevronDown size={14} style={{ color:'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', transition:'transform 140ms var(--ease-out)', flexShrink:0 }}/>
      </button>
      {open && (
        <div
          ref={listRef}
          role="listbox"
          style={{
            position:'absolute', top:'calc(100% + 6px)', left:0, right:0,
            background:'var(--surface-elevated)', border:'1px solid var(--border)', borderRadius:10,
            boxShadow:'var(--shadow-lg)', padding:6, zIndex:80, maxHeight:220, overflowY:'auto',
            animation: 'selectIn 140ms var(--ease-out)',
          }} className="scroll-smooth">
          {options.map((opt,i)=>{
            const active=i===focusedIdx
            const sel=opt.value===value
            return (
              <div
                key={opt.value}
                data-idx={i}
                role="option"
                aria-selected={sel}
                onMouseEnter={()=>setFocusedIdx(i)}
                onClick={()=>{ onChange(opt.value); setOpen(false) }}
                style={{
                  minHeight:34, borderRadius:7, background: active ? 'var(--accent)' : sel ? 'var(--surface-active)' : 'transparent',
                  color: active ? 'white' : sel ? 'var(--text-primary)' : 'var(--text-secondary)',
                  display:'flex', alignItems:'center', gap:8, padding:'0 10px', cursor:'pointer',
                  fontSize:12.5, fontWeight: sel ? 600 : 500,
                  border: sel && !active ? '1px solid var(--border)' : '1px solid transparent',
                }}>
                <span style={{ width:16, display:'grid', placeItems:'center', flexShrink:0 }}>
                  {sel && <Check size={12} style={{ color: active ? 'white' : 'var(--accent)' }}/>}
                </span>
                <span style={{ flex:1, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{opt.label}</span>
                {opt.desc && <span style={{ fontSize:11, color: active ? 'rgba(255,255,255,0.7)' : 'var(--text-muted)', flexShrink:0 }}>{opt.desc}</span>}
              </div>
            )
          })}
        </div>
      )}
      <style>{`@keyframes selectIn { from { opacity:0; transform: translateY(4px) scale(0.98); } to { opacity:1; transform: none; } }`}</style>
    </div>
  )
}
