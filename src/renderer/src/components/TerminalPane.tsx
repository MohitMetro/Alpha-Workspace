import { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { useWorkspaceStore } from '../store/workspaceStore'
import { XTERM_THEMES } from '../themes'
import '@xterm/xterm/css/xterm.css'

interface TerminalPaneProps {
  terminalId: string
  visible: boolean
}

const terminalCache = new Map<string, { term: Terminal; fitAddon: FitAddon }>()

function disposeTerminal(terminalId: string) {
  const cached = terminalCache.get(terminalId)
  if (cached) {
    try {
      cached.term.dispose()
    } catch {}
    terminalCache.delete(terminalId)
  }
}

export default function TerminalPane({ terminalId, visible }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<{ term: Terminal; fitAddon: FitAddon } | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)

  const terminals = useWorkspaceStore((s) => s.terminals)
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const focusTerminal = useWorkspaceStore((s) => s.focusTerminal)
  const settings = useWorkspaceStore((s) => s.settings)
  const terminal = terminals.find((t) => t.id === terminalId)
  const workspaceId = terminal?.workspaceId ?? ''

  const closeMenu = useCallback(() => setMenuPos(null), [])

  const handleCopy = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (cached) {
      const sel = cached.term.getSelection()
      if (sel) navigator.clipboard.writeText(sel)
    }
    closeMenu()
  }, [terminalId, closeMenu])

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) window.electronAPI.terminal.write(terminalId, text)
    } catch {}
    closeMenu()
  }, [terminalId, closeMenu])

  const handleSelectAll = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (cached) {
      cached.term.selectAll()
    }
    closeMenu()
  }, [terminalId, closeMenu])

  useEffect(() => {
    if (!menuPos) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) closeMenu()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuPos, closeMenu])

  useEffect(() => {
    if (!containerRef.current || !workspaceId) return

    const container = containerRef.current
    let cached = terminalCache.get(terminalId)

    if (!cached) {
        const term = new Terminal({
        cursorBlink: true,
        cursorStyle: 'bar',
        cursorWidth: 2,
        rightClickSelectsWord: false,
        fontSize: 13,
        lineHeight: 1.4,
        fontWeight: '400',
        fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', 'SF Mono', 'Cascadia Code', ui-monospace, monospace",
        theme: XTERM_THEMES[settings.theme],
        allowTransparency: true
      })

      const fitAddon = new FitAddon()
      term.loadAddon(fitAddon)
      term.open(container)

      term.onData((data) => {
        window.electronAPI.terminal.write(terminalId, data)
      })

      term.onResize(({ cols, rows }) => {
        window.electronAPI.terminal.resize(terminalId, cols, rows)
      })

      cached = { term, fitAddon }
      terminalCache.set(terminalId, cached)

      window.electronAPI.terminal.create(workspaceId, terminalId).catch(() => {})
    } else {
      const { term } = cached
      if (term.element) {
        container.appendChild(term.element)
      }
    }

    const { term } = cached
    termRef.current = cached

    const doFit = () => {
      const c = terminalCache.get(terminalId)
      if (!c) return
      if (container.clientHeight > 0 && container.clientWidth > 0) {
        c.fitAddon.fit()
      }
    }

    doFit()
    requestAnimationFrame(() => doFit())

    // Coalesce bursts of resize callbacks (e.g. while dragging the sidebar or a
    // split gutter) into a single fit per animation frame. fitAddon.fit()
    // reflows the terminal and can trigger a PTY resize IPC, so running it on
    // every callback is what made resizing feel janky.
    let resizeRaf = 0
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRaf) return
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0
        doFit()
      })
    })
    resizeObserver.observe(container)

    const cleanupData = window.electronAPI.terminal.onData((id, data) => {
      if (id === terminalId) term.write(data)
    })

    let retryAttempts = 0
    const retryFit = () => {
      const c = terminalCache.get(terminalId)
      if (!c) return
      if (container.clientHeight > 0 && container.clientWidth > 0) {
        c.fitAddon.fit()
        return
      }
      if (retryAttempts < 20) {
        retryAttempts++
        retryTimerRef.current = setTimeout(retryFit, 50)
      }
    }
    retryTimerRef.current = setTimeout(retryFit, 100)

    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      cleanupData()
      resizeObserver.disconnect()
      try {
        if (term.element && term.element.parentElement) {
          term.element.parentElement.removeChild(term.element)
        }
      } catch {}
      termRef.current = null
    }
  }, [terminalId, workspaceId])

  useEffect(() => {
    if (!visible) return
    const cached = terminalCache.get(terminalId)
    if (!cached) return
    let active = true
    let attempts = 0
    const tryFit = () => {
      if (!active) return
      const cr = containerRef.current
      if (!cr) return
      if (cr.clientHeight > 0 && cr.clientWidth > 0) {
        cached.fitAddon.fit()
        cached.term.focus()
      } else if (attempts < 10) {
        attempts++
        setTimeout(tryFit, 50)
      }
    }
    requestAnimationFrame(() => tryFit())
    return () => { active = false }
  }, [visible, terminalId])

  useEffect(() => {
    const cached = terminalCache.get(terminalId)
    if (cached) {
      if (cached.term.options.fontSize !== settings.fontSize) {
        cached.term.options.fontSize = settings.fontSize
      }
      cached.term.options.theme = XTERM_THEMES[settings.theme]
      
      requestAnimationFrame(() => {
        if (containerRef.current?.clientHeight && containerRef.current?.clientWidth) {
          cached.fitAddon.fit()
        }
      })
    }
  }, [settings.theme, settings.fontSize, terminalId])

  useEffect(() => {
    if (focusedTerminalId === terminalId) {
      const cached = terminalCache.get(terminalId)
      if (cached) {
        cached.term.focus()
      }
    }
  }, [focusedTerminalId, terminalId])

  useEffect(() => {
    const cleanup = window.electronAPI.terminal.onExit((id, exitCode) => {
      if (id !== terminalId) return
      const cached = terminalCache.get(id)
      if (cached && cached.term.element) {
        cached.term.write(`\r\n\x1b[90m[Process exited with code ${exitCode}]\x1b[0m\r\n`)
      }
      disposeTerminal(id)
    })
    return cleanup
  }, [terminalId])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    focusTerminal(terminalId)
    setMenuPos({ x: e.clientX, y: e.clientY })
  }, [terminalId, focusTerminal])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('text/plain')) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const path = e.dataTransfer.getData('text/plain')
    if (!path) return
    const text = path.includes(' ') ? `'${path}' ` : `${path} `
    window.electronAPI.terminal.write(terminalId, text)
    focusTerminal(terminalId)
  }, [terminalId, focusTerminal])

  const hasSelection = (() => {
    const cached = terminalCache.get(terminalId)
    return !!cached?.term.getSelection()
  })()

  return (
    <>
      <div ref={containerRef} className="terminal-instance" onClick={() => focusTerminal(terminalId)} onContextMenu={handleContextMenu} onDragOver={handleDragOver} onDrop={handleDrop} />
      {menuPos && (
        <div ref={menuRef} className="term-context-menu" style={{ left: menuPos.x, top: menuPos.y }}>
          <button className="term-context-item" onClick={handleCopy} disabled={!hasSelection}>Copy</button>
          <button className="term-context-item" onClick={handlePaste}>Paste</button>
          <div className="term-context-separator" />
          <button className="term-context-item" onClick={handleSelectAll}>Select All</button>
        </div>
      )}
    </>
  )
}

