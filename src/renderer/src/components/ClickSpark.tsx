import { memo, useEffect, useRef } from 'react'

interface ClickSparkProps {
  color: string
  size?: number
  radius?: number
  count?: number
  duration?: number
}

interface Spark {
  x: number
  y: number
  angle: number
  start: number
}

/**
 * Overlays its parent and emits a burst on click. Renders nothing but a
 * pointer-transparent canvas, so it can be dropped into an existing layout
 * without wrapping or reflowing anything.
 *
 * The rAF loop only runs while sparks are alive — idle cost is zero.
 */
function ClickSpark({
  color,
  size = 11,
  radius = 18,
  count = 8,
  duration = 420
}: ClickSparkProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const colorRef = useRef(color)
  colorRef.current = color

  useEffect(() => {
    const canvas = canvasRef.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    let sparks: Spark[] = []
    let frame = 0
    let running = false

    const resize = (): void => {
      const rect = parent.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(rect.width * dpr)
      canvas.height = Math.floor(rect.height * dpr)
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (now: number): void => {
      const { width, height } = canvas.getBoundingClientRect()
      ctx.clearRect(0, 0, width, height)

      ctx.strokeStyle = colorRef.current
      ctx.lineWidth = 2
      ctx.lineCap = 'round'

      sparks = sparks.filter((spark) => {
        const elapsed = now - spark.start
        if (elapsed >= duration) return false

        const t = elapsed / duration
        const eased = t * (2 - t) // ease-out quad
        const distance = eased * radius
        const length = size * (1 - eased)
        const cos = Math.cos(spark.angle)
        const sin = Math.sin(spark.angle)

        ctx.globalAlpha = 1 - eased
        ctx.beginPath()
        ctx.moveTo(spark.x + distance * cos, spark.y + distance * sin)
        ctx.lineTo(spark.x + (distance + length) * cos, spark.y + (distance + length) * sin)
        ctx.stroke()
        return true
      })
      ctx.globalAlpha = 1

      if (sparks.length > 0) {
        frame = requestAnimationFrame(draw)
      } else {
        running = false
      }
    }

    const handleClick = (e: MouseEvent): void => {
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const now = performance.now()

      for (let i = 0; i < count; i++) {
        sparks.push({ x, y, angle: (2 * Math.PI * i) / count, start: now })
      }
      if (!running) {
        running = true
        frame = requestAnimationFrame(draw)
      }
    }

    const observer = new ResizeObserver(() => resize())
    observer.observe(parent)
    resize()
    parent.addEventListener('click', handleClick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      parent.removeEventListener('click', handleClick)
    }
  }, [size, radius, count, duration])

  return <canvas ref={canvasRef} className="aw-spark" aria-hidden="true" />
}

export default memo(ClickSpark)
