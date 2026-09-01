import type { ReactNode, ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({ variant='secondary', size='md', children, icon, ...props }: { variant?:Variant; size?: 'sm'|'md'|'lg'; icon?: ReactNode; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const h = size==='sm' ? 26 : size==='lg' ? 32 : 28
  const bg = variant==='primary' ? 'var(--accent)' : variant==='secondary' ? 'var(--surface-control)' : variant==='ghost' ? 'transparent' : 'rgba(224,98,98,0.12)'
  const color = variant==='primary' ? 'white' : variant==='danger' ? 'var(--danger)' : 'var(--text-secondary)'
  const border = variant==='primary' ? '1px solid var(--accent)' : variant==='ghost' ? '1px solid transparent' : '1px solid var(--border)'
  return (
    <button
      {...props}
      style={{
        height:h, borderRadius:7, background:bg, color, border,
        display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6,
        padding: variant==='ghost' ? '0 8px' : '0 12px', fontSize:12.5, fontWeight:600, cursor:'pointer',
        boxShadow: variant==='primary' ? '0 1px 2px rgba(0,0,0,0.2)' : 'none',
        transition:'background 120ms, border-color 120ms, color 120ms, transform 80ms',
        opacity: props.disabled ? 0.5 : 1,
        ...(props.style||{}),
      }}
      onMouseEnter={e=>{
        if(props.disabled) return
        if(variant==='secondary') e.currentTarget.style.background='var(--surface-control-hover)'
        if(variant==='ghost') e.currentTarget.style.background='var(--surface)'
      }}
      onMouseLeave={e=>{
        if(variant==='secondary') e.currentTarget.style.background='var(--surface-control)'
        if(variant==='ghost') e.currentTarget.style.background='transparent'
      }}>
      {icon} {children}
    </button>
  )
}
