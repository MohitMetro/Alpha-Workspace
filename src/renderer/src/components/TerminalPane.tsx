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

const XTERM_THEMES = {
  'neon-noir': {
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
  dracula: {
    background: '#282a36',
    foreground: '#f8f8f2',
    cursor: '#bd93f9',
    cursorAccent: '#282a36',
    selectionBackground: 'rgba(189,147,249,0.3)',
    selectionForeground: '#f8f8f2',
    black:          '#21222c',
    red:            '#ff5555',
    green:          '#50fa7b',
    yellow:         '#f1fa8c',
    blue:           '#bd93f9',
    magenta:        '#ff79c6',
    cyan:           '#8be9fd',
    white:          '#f8f8f2',
    brightBlack:    '#6272a4',
    brightRed:      '#ff6e6e',
    brightGreen:    '#69ff94',
    brightYellow:   '#ffffa5',
    brightBlue:     '#d6acff',
    brightMagenta:  '#ff92df',
    brightCyan:     '#a4ffff',
    brightWhite:    '#ffffff'
  },
  light: {
    background: '#ffffff',
    foreground: '#111827',
    cursor: '#6d28d9',
    cursorAccent: '#ffffff',
    selectionBackground: 'rgba(109,40,217,0.2)',
    selectionForeground: '#111827',
    black:          '#f3f4f6',
    red:            '#ef4444',
    green:          '#22c55e',
    yellow:         '#eab308',
    blue:           '#3b82f6',
    magenta:        '#a855f7',
    cyan:           '#06b6d4',
    white:          '#111827',
    brightBlack:    '#d1d5db',
    brightRed:      '#f87171',
    brightGreen:    '#4ade80',
    brightYellow:   '#facc15',
    brightBlue:     '#60a5fa',
    brightMagenta:  '#c084fc',
    brightCyan:     '#22d3ee',
    brightWhite:    '#000000'
  },
  oceanic: {
    background: '#1b2b34',
    foreground: '#d8dee9',
    cursor: '#5fb3b3',
    cursorAccent: '#1b2b34',
    selectionBackground: 'rgba(95, 179, 179, 0.3)',
    selectionForeground: '#d8dee9',
    black:          '#343d46',
    red:            '#ec5f67',
    green:          '#99c794',
    yellow:         '#fac863',
    blue:           '#6699cc',
    magenta:        '#c594c5',
    cyan:           '#5fb3b3',
    white:          '#d8dee9',
    brightBlack:    '#4f5b66',
    brightRed:      '#ec5f67',
    brightGreen:    '#99c794',
    brightYellow:   '#fac863',
    brightBlue:     '#6699cc',
    brightMagenta:  '#c594c5',
    brightCyan:     '#5fb3b3',
    brightWhite:    '#ffffff'
  },
  monokai: {
    background: '#272822',
    foreground: '#f8f8f2',
    cursor: '#a6e22e',
    cursorAccent: '#272822',
    selectionBackground: 'rgba(166, 226, 46, 0.3)',
    selectionForeground: '#f8f8f2',
    black:          '#49483e',
    red:            '#f92672',
    green:          '#a6e22e',
    yellow:         '#e6db74',
    blue:           '#66d9ef',
    magenta:        '#ae81ff',
    cyan:           '#a1efe4',
    white:          '#f8f8f2',
    brightBlack:    '#75715e',
    brightRed:      '#f92672',
    brightGreen:    '#a6e22e',
    brightYellow:   '#e6db74',
    brightBlue:     '#66d9ef',
    brightMagenta:  '#ae81ff',
    brightCyan:     '#a1efe4',
    brightWhite:    '#ffffff'
  },
  cyberpunk: {
    background: '#0d0415',
    foreground: '#fdfc00',
    cursor: '#ff0055',
    cursorAccent: '#0d0415',
    selectionBackground: 'rgba(255, 0, 85, 0.3)',
    selectionForeground: '#fdfc00',
    black:          '#2a1240',
    red:            '#ff0055',
    green:          '#00ffcc',
    yellow:         '#fdfc00',
    blue:           '#00d4ff',
    magenta:        '#b698d2',
    cyan:           '#00ffcc',
    white:          '#ffffff',
    brightBlack:    '#46305a',
    brightRed:      '#ff0055',
    brightGreen:    '#00ffcc',
    brightYellow:   '#fdfc00',
    brightBlue:     '#00d4ff',
    brightMagenta:  '#b698d2',
    brightCyan:     '#00ffcc',
    brightWhite:    '#ffffff'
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
        cursorStyle: 'line',
        cursorWidth: 2,
        rightClickSelectsWord: false,
        fontSize: 13,
        lineHeight: 1.4,
        fontWeight: '400',
        fontFamily: "'Geist Mono', 'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace",
        theme: XTERM_THEMES['neon-noir'],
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
    const cached = terminalCache.get(terminalId)
    if (cached) {
      if (cached.term.options.fontSize !== settings.fontSize) {
        cached.term.options.fontSize = settings.fontSize
      }
      cached.term.options.theme = XTERM_THEMES[settings.theme] || XTERM_THEMES['neon-noir']
      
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
