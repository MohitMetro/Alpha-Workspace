import { useRef, useState } from 'react'

export function Slider({ value, min, max, step=1, onChange, label, unit, width=280 }: { value:number; min:number; max:number; step?:number; onChange:(v:number)=>void; label?:string; unit?:string; width?: number }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const pct = ((value - min) / (max - min)) * 100

  const updateFromClient = (clientX:number)=>{
    const rect = trackRef.current?.getBoundingClientRect()
    if(!rect) return
    const x = Math.min(rect.right, Math.max(rect.left, clientX))
    const ratio = (x - rect.left) / rect.width
    const raw = min + ratio * (max - min)
    const stepped = Math.round(raw / step) * step
    const clamped = Math.min(max, Math.max(min, parseFloat(stepped.toFixed(2))))
    onChange(clamped)
  }

  return (
    <div style={{ width, maxWidth:'100%', display:'flex', flexDirection:'column', gap:6 }}>
      {label && (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', fontSize:11, fontWeight:600, letterSpacing:0.2, color:'var(--text-muted)' }}>
          <span>{label}</span>
          <span style={{ fontFamily:'var(--font-mono)', fontSize:11, color:'var(--text-secondary)', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:5, padding:'1px 6px' }}>{value}{unit ?? ''}</span>
        </div>
      )}
      <div
        ref={trackRef}
        onMouseDown={e=>{
          setDragging(true)
          updateFromClient(e.clientX)
          const onMove=(ev:MouseEvent)=> updateFromClient(ev.clientX)
          const onUp=()=>{ setDragging(false); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp)}
          window.addEventListener('mousemove', onMove)
          window.addEventListener('mouseup', onUp)
        }}
        onKeyDown={e=>{
          if(e.key==='ArrowRight' || e.key==='ArrowUp') { e.preventDefault(); onChange(Math.min(max, value+step)) }
          if(e.key==='ArrowLeft' || e.key==='ArrowDown') { e.preventDefault(); onChange(Math.max(min, value-step)) }
          if(e.key==='Home') onChange(min)
          if(e.key==='End') onChange(max)
        }}
        tabIndex={0}
        role="slider"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        style={{
          height:28, display:'flex', alignItems:'center', cursor:'pointer', outline:'none',
          borderRadius:999, position:'relative',
        }}>
        <div style={{ position:'absolute', left:0, right:0, top:'50%', height:4, transform:'translateY(-50%)', background:'var(--surface-active)', borderRadius:999, overflow:'hidden' }}>
          <div style={{ position:'absolute', left:0, top:0, bottom:0, width:`${pct}%`, background:'var(--accent)', borderRadius:999, transition: dragging ? 'none' : 'width 120ms var(--ease-out)' }}/>
        </div>
        <div style={{
          position:'absolute', left:`calc(${pct}% - 8px)`, top:'50%', width:16, height:16, borderRadius:'50%', background: dragging ? 'var(--accent)' : 'white',
          border: dragging ? '2px solid white' : '1px solid var(--border-strong)', boxShadow: dragging ? '0 0 0 4px var(--accent-subtle), 0 2px 8px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.3)',
          transform:'translateY(-50%)', transition: dragging ? 'none' : 'left 120ms var(--ease-out), background 120ms, box-shadow 120ms',
          display:'grid', placeItems:'center',
        }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background: dragging ? 'white' : 'var(--accent)', opacity: dragging ? 1 : 0.9 }}/>
        </div>
      </div>
    </div>
  )
}
