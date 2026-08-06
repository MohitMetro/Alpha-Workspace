import { memo, useEffect, useRef } from 'react'

interface LetterGlitchProps {
  /** Hex colors the glyphs cycle between. Feed theme tokens, not literals. */
  colors: string[]
  /** ms between glitch ticks — lower is more frantic. */
  speed?: number
  /** Fraction of glyphs rescrambled each tick. */
  churn?: number
  /** Fade color changes instead of snapping. */
  smooth?: boolean
  /** Fade the edges into the surrounding surface. */
  vignette?: boolean
  className?: string
}

interface Letter {
  char: string
  color: string
  target: string
  progress: number
}

const CHARS = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$&*()-_+=/[]{};:<>.,|~^%0123456789')
const FONT_SIZE = 14
const CELL_W = 11
const CELL_H = 20
/** Smooth-transition redraws are capped here; the glitch tick is independent. */
const MAX_FPS = 30

function parseColor(input: string): { r: number; g: number; b: number } {
  let hex = input.trim()
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(hex)
  if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3] }
  hex = hex.replace(/^#?([a-f\d])([a-f\d])([a-f\d])$/i, (_m, r, g, b) => `${r}${r}${g}${g}${b}${b}`)
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return m
    ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
    : { r: 128, g: 128, b: 128 }
}

function LetterGlitch({
  colors,
  speed = 70,
  churn = 0.05,
  smooth = true,
  vignette = true,
  className = ''
}: LetterGlitchProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const colorsRef = useRef(colors)
  colorsRef.current = colors.length ? colors : ['#666666']

  useEffect(() => {
    const canvas = canvasRef.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let letters: Letter[] = []
    let columns = 0
    let rows = 0
    /** Indices needing a repaint this frame — keeps per-frame work at ~churn%. */
    let dirty = new Set<number>()
    let frame = 0
    let lastTick = 0
    let lastDraw = 0

    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

    const cellRect = (i: number): [number, number] => [
      (i % columns) * CELL_W,
      Math.floor(i / columns) * CELL_H
    ]

    const paint = (i: number): void => {
      const letter = letters[i]
      if (!letter) return
      const [x, y] = cellRect(i)
      // Transparent canvas, so clearing a cell reveals the themed surface below.
      ctx.clearRect(x, y, CELL_W, CELL_H)
      ctx.fillStyle = letter.color
      ctx.fillText(letter.char, x, y)
    }

    const paintAll = (): void => {
      const { width, height } = canvas.getBoundingClientRect()
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < letters.length; i++) paint(i)
    }

    const resize = (): void => {
      const rect = parent.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const dpr = window.devicePixelRatio || 1

      canvas.width = Math.floor(rect.width * dpr)
      canvas.height = Math.floor(rect.height * dpr)
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.font = `${FONT_SIZE}px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace`
      ctx.textBaseline = 'top'

      columns = Math.ceil(rect.width / CELL_W)
      rows = Math.ceil(rect.height / CELL_H)

      letters = Array.from({ length: columns * rows }, () => {
        const color = pick(colorsRef.current)
        return { char: pick(CHARS), color, target: color, progress: 1 }
      })
      dirty = new Set()
      paintAll()
    }

    const tick = (): void => {
      const count = Math.max(1, Math.floor(letters.length * churn))
      for (let n = 0; n < count; n++) {
        const i = Math.floor(Math.random() * letters.length)
        const letter = letters[i]
        if (!letter) continue
        letter.char = pick(CHARS)
        letter.target = pick(colorsRef.current)
        if (smooth) {
          letter.progress = 0
        } else {
          letter.color = letter.target
          letter.progress = 1
        }
        dirty.add(i)
      }
    }

    const advance = (): void => {
      for (const i of dirty) {
        const letter = letters[i]
        if (!letter || letter.progress >= 1) continue
        letter.progress = Math.min(1, letter.progress + 0.08)
        const from = parseColor(letter.color)
        const to = parseColor(letter.target)
        const t = letter.progress
        letter.color = `rgb(${Math.round(from.r + (to.r - from.r) * t)}, ${Math.round(
          from.g + (to.g - from.g) * t
        )}, ${Math.round(from.b + (to.b - from.b) * t)})`
      }
    }

    const loop = (now: number): void => {
      frame = requestAnimationFrame(loop)
      if (document.hidden) return

      const glitched = now - lastTick >= speed
      if (glitched) {
        tick()
        lastTick = now
      }
      if (!glitched && dirty.size === 0) return
      if (now - lastDraw < 1000 / MAX_FPS) return

      if (smooth) advance()
      for (const i of dirty) paint(i)
      // Settled glyphs stop costing anything until they glitch again.
      for (const i of [...dirty]) if (letters[i]?.progress >= 1) dirty.delete(i)
      lastDraw = now
    }

    const observer = new ResizeObserver(() => resize())
    observer.observe(parent)
    resize()

    if (!reduceMotion) frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [speed, churn, smooth])

  return (
    <div className={`aw-glitch${vignette ? ' vignette' : ''} ${className}`.trim()} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
}

export default memo(LetterGlitch)
