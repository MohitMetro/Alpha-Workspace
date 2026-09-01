export function Switch({ checked, onChange, label, desc }: { checked:boolean; onChange:(v:boolean)=>void; label: string; desc?:string }) {
  return (
    <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', userSelect:'none' }}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={()=>onChange(!checked)}
        onKeyDown={e=>{ if(e.key==='Enter' || e.key===' ') { e.preventDefault(); onChange(!checked) } }}
        style={{
          width:36, height:20, borderRadius:999, background: checked ? 'var(--accent)' : 'var(--surface-active)',
          border: checked ? '1px solid var(--accent)' : '1px solid var(--border)',
          position:'relative', cursor:'pointer', flexShrink:0, transition:'background 150ms var(--ease-out), border-color 150ms',
          boxShadow: checked ? '0 0 0 3px var(--accent-subtle)' : 'none',
        }}>
        <span style={{
          position:'absolute', top:2, left: checked ? 18 : 2, width:14, height:14, borderRadius:'50%', background:'white',
          boxShadow:'0 1px 2px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.08)', transition:'left 150ms var(--ease-out)', display:'block'
        }}/>
      </button>
      <span style={{ flex:1 }}>
        <span style={{ display:'block', fontSize:12.5, fontWeight:600, color:'var(--text-primary)', lineHeight:'14px' }}>{label}</span>
        {desc && <span style={{ display:'block', fontSize:11.5, color:'var(--text-muted)', lineHeight:'13px', marginTop:2 }}>{desc}</span>}
      </span>
    </label>
  )
}
