import { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { useWorkspaceStore } from '../store/workspaceStore'
import '@xterm/xterm/css/xterm.css'

interface TerminalPaneProps {
  terminalId: string
  visible: boolean
}

const terminalCache = new Map<string, { term: Terminal; fitAddon: FitAddon }>()

export default function TerminalPane({ terminalId, visible }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<{ term: Terminal; fitAddon: FitAddon } | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)

  const terminals = useWorkspaceStore((s) => s.terminals)
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const focusTerminal = useWorkspaceStore((s) => s.focusTerminal)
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
        cursorStyle: 'line',
        cursorWidth: 2,
        rightClickSelectsWord: false,
        fontSize: 13,
        lineHeight: 1.4,
        fontWeight: '400',
        fontFamily: "'Geist Mono', 'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace",
        theme: {
          background: '#11111c',
          foreground: '#e2e0f0',
          cursor: '#7c3aed',
          cursorAccent: '#11111c',
          selectionBackground: 'rgba(124,58,237,0.28)',
          selectionForeground: '#e2e0f0',
          black:          '#1e1e2e',
          red:            '#f38ba8',
          green:          '#a6e3a1',
          yellow:         '#f9e2af',
          blue:           '#89b4fa',
          magenta:        '#cba6f7',
          cyan:           '#89dceb',
          white:          '#cdd6f4',
          brightBlack:    '#585b70',
          brightRed:      '#f38ba8',
          brightGreen:    '#a6e3a1',
          brightYellow:   '#f9e2af',
          brightBlue:     '#89b4fa',
          brightMagenta:  '#cba6f7',
          brightCyan:     '#89dceb',
          brightWhite:    '#a6adc8'
        },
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

      window.electronAPI.terminal.create(workspaceId, terminalId)
    } else {
      const { term } = cached
      if (term.element) {
        container.appendChild(term.element)
      }
    }

    const { term, fitAddon } = cached
    termRef.current = cached

    const doFit = () => {
      if (container.clientHeight > 0 && container.clientWidth > 0) {
        fitAddon.fit()
      }
    }

    doFit()
    requestAnimationFrame(() => doFit())

    const resizeObserver = new ResizeObserver(() => {
      doFit()
    })
    resizeObserver.observe(container)

    const cleanupData = window.electronAPI.terminal.onData((id, data) => {
      if (id === terminalId) term.write(data)
    })

    const cleanupExit = window.electronAPI.terminal.onExit((id, exitCode) => {
      if (id === terminalId) {
        term.write(`\r\n\x1b[90m[Process exited with code ${exitCode}]\x1b[0m\r\n`)
      }
    })

    let retryAttempts = 0
    const retryFit = () => {
      if (container.clientHeight > 0 && container.clientWidth > 0) {
        fitAddon.fit()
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
      cleanupData()
      cleanupExit()
      resizeObserver.disconnect()
      if (term.element && term.element.parentElement) {
        term.element.parentElement.removeChild(term.element)
      }
      termRef.current = null
    }
  }, [terminalId, workspaceId])

  useEffect(() => {
    if (visible) {
      const cached = terminalCache.get(terminalId)
      if (cached) {
        let attempts = 0
        const tryFit = () => {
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
      }
    }
  }, [visible, terminalId])

  useEffect(() => {
    if (focusedTerminalId === terminalId) {
      const cached = terminalCache.get(terminalId)
      if (cached) {
        cached.term.focus()
      }
    }
  }, [focusedTerminalId, terminalId])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    focusTerminal(terminalId)
    setMenuPos({ x: e.clientX, y: e.clientY })
  }, [terminalId, focusTerminal])

  const hasSelection = (() => {
    const cached = terminalCache.get(terminalId)
    return !!cached?.term.getSelection()
  })()

  return (
    <>
      <div ref={containerRef} className="terminal-instance" onClick={() => focusTerminal(terminalId)} onContextMenu={handleContextMenu} />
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
