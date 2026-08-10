import { useCallback } from 'react'

/**
 * Tracks the cursor as CSS custom properties so a `.aw-spotlight` element can
 * render a follow-the-mouse glow. No animation frames — the compositor does it.
 */
export function useSpotlight(): (e: React.MouseEvent<HTMLElement>) => void {
  return useCallback((e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
  }, [])
}
