import { useEffect, useState } from 'react'

/**
 * Resolves CSS custom properties off `document.body` so components can follow
 * the active `theme-*` class instead of hardcoding colors. Re-reads whenever
 * `revision` changes (pass `settings.theme`).
 */
export function useCssVars(names: string[], revision: unknown): string[] {
  const key = names.join('|')
  const [values, setValues] = useState<string[]>(() => names.map(() => ''))

  useEffect(() => {
    // Theme class lands in a layout effect on <body>; read after paint so the
    // freshly applied `theme-*` class is what we sample.
    const id = requestAnimationFrame(() => {
      const computed = getComputedStyle(document.body)
      setValues(key.split('|').map((n) => computed.getPropertyValue(n).trim()))
    })
    return () => cancelAnimationFrame(id)
  }, [key, revision])

  return values
}
