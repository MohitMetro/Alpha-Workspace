import { useEffect, useRef, useState, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { useWorkspaceStore } from '../store/workspaceStore'
import { XTERM_THEMES } from '../themes'
import { ThemeType } from '../types'
import '@xterm/xterm/css/xterm.css'

interface TerminalPaneProps {
  terminalId: string
  visible: boolean
  resizeKey?: number
}

const terminalCache = new Map<string, { term: Terminal; fitAddon: FitAddon; searchAddon: SearchAddon }>()

// Let the pane's CSS background (alpha'd by --window-opacity) show through the
// xterm canvas. Colors otherwise match --bg-terminal per theme, so the default
// fully-opaque look is unchanged. Use #00000000 (not 'transparent') — xterm's
// color parser only accepts hex/rgb() and throws on other CSS keywords.
function themedTerminalColors(theme: ThemeType) {
  return { ...XTERM_THEMES[theme], background: '#00000000' }
}

export function disposeTerminal(terminalId: string) {
  const cached = terminalCache.get(terminalId)
  if (cached) {
    try {
      cached.term.dispose()
    } catch {}
    terminalCache.delete(terminalId)
  }
}

export default function TerminalPane({ terminalId, visible, resizeKey }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<{ term: Terminal; fitAddon: FitAddon; searchAddon: SearchAddon } | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)
  const [hasSelection, setHasSelection] = useState(false)
  // Scrolling updates the indicator by writing the DOM directly (via ref)
  // rather than through React state: routing every scroll frame through a
  // setState + re-render was the main source of terminal scroll jank, and the
  // indicator's backdrop blur made each of those repaints expensive.
  const scrollInfoRef = useRef<HTMLDivElement>(null)
  const lastScrollKeyRef = useRef<string>('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMatches, setSearchMatches] = useState<{ current: number; total: number } | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const terminals = useWorkspaceStore((s) => s.terminals)
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const focusTerminal = useWorkspaceStore((s) => s.focusTerminal)
  // Subscribe to only the fields this pane actually consumes. Subscribing to the
  // whole settings object re-rendered every terminal pane whenever ANY setting
  // changed (e.g. toggling hideTabBar), which is what made the switch feel laggy.
  const settings = useWorkspaceStore(useShallow((s) => ({
    cursorStyle: s.settings.cursorStyle,
    fontSize: s.settings.fontSize,
    theme: s.settings.theme
  })))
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
    let term: Terminal

    if (!cached) {
        term = new Terminal({
        cursorBlink: true,
        cursorStyle: settings.cursorStyle || 'bar',
        cursorWidth: 2,
        rightClickSelectsWord: false,
        fontSize: settings.fontSize || 13,
        lineHeight: 1.4,
        fontWeight: '400',
        // Higher than the default (1) so a single wheel notch scrolls several
        // lines at once instead of one — wheel/trackpad scrolling feels
        // responsive rather than stepping line-by-line.
        scrollSensitivity: 3,
        fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', 'SF Mono', 'Cascadia Code', ui-monospace, monospace",
        theme: themedTerminalColors(settings.theme),
        allowTransparency: true
      })

      const fitAddon = new FitAddon()
      const searchAddon = new SearchAddon()
      term.loadAddon(fitAddon)
      term.loadAddon(searchAddon)
      term.open(container)

      // xterm 5.5 computes scrollBarWidth once in the Viewport constructor
      // (offsetWidth - scrollArea.offsetWidth || 15), when the element isn't
      // laid out yet, so it permanently reserves ~15–21px on the right — an
      // asymmetric dead stripe even though the native rail is hidden in CSS.
      // The terminal still scrolls (wheel/keys + the ↑N/M pill) through the
      // overflow-y:auto viewport, so reserving 0 is correct and makes the
      // text padding symmetric (8px all around).
      ;(term as unknown as { _core: { viewport: { scrollBarWidth: number } } })._core.viewport.scrollBarWidth = 0

      cached = { term, fitAddon, searchAddon }
      terminalCache.set(terminalId, cached)

      const profiles = useWorkspaceStore.getState().settings.profiles
      const defaultProfile = profiles.length > 0 ? profiles[0] : undefined
      const profileCommand = defaultProfile && defaultProfile.command && defaultProfile.command.trim()
        ? defaultProfile.command.trim()
        : undefined
      const profileArgs = defaultProfile && Array.isArray(defaultProfile.args) && defaultProfile.args.length > 0
        ? defaultProfile.args
        : undefined
      window.electronAPI.terminal.create(
        workspaceId,
        terminalId,
        profileCommand,
        profileArgs
      ).then((ok) => {
        if (!ok) {
          term.write('\x1b[91m[Failed to start terminal — could not spawn shell]\x1b[0m\r\n')
        }
      }).catch(() => {})
    } else {
      term = cached.term
      if (term.element) {
        container.appendChild(term.element)
      }
    }

    // These listeners live on the cached xterm instance, which outlives a
    // single pane mount. Register them on every mount and dispose on unmount:
    // otherwise a remount would either stack duplicate handlers (duplicate
    // onData re-sends keystrokes; duplicate onScroll multiplies scroll work
    // and janks) or, after the first unmount, leave the terminal with no
    // listeners at all.
    const dataDisposable = term.onData((data) => {
      window.electronAPI.terminal.write(terminalId, data)

      if (data === '\r' || data === '\n') {
        const buffer = term.buffer.active
        const line = buffer.getLine(buffer.cursorY)
        if (line) {
          const text = line.translateToString(true) || ''
          const cdMatch = text.match(/^\s*cd\s+([^\s;]+)/)
          if (cdMatch) {
            const path = cdMatch[1].replace(/^['"]|['"]$/g, '')
            useWorkspaceStore.getState().setTerminalCwd(terminalId, path)
          }
        }
      }
    })

    let scrollRaf = 0
    const scrollDisposable = term.onScroll(() => {
      if (scrollRaf) return
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0
        const buffer = term.buffer.active
        const cursor = buffer.baseY + buffer.cursorY
        const total = buffer.length
        const el = scrollInfoRef.current
        if (!el) return
        if (cursor < total - 1) {
          const key = `${cursor}/${total}`
          if (key !== lastScrollKeyRef.current) {
            lastScrollKeyRef.current = key
            el.textContent = `↑ ${cursor} / ${total}`
            el.title = `${cursor} / ${total} lines`
          }
          el.style.display = 'block'
        } else if (lastScrollKeyRef.current !== '') {
          lastScrollKeyRef.current = ''
          el.style.display = 'none'
        }
      })
    })

    const resizeDisposable = term.onResize(({ cols, rows }) => {
      window.electronAPI.terminal.resize(terminalId, cols, rows)
    })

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
      dataDisposable.dispose()
      scrollDisposable.dispose()
      resizeDisposable.dispose()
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
    if (!cached) return
    // SplitView bumps resizeKey when the split area's size changes (split
    // gutter drags, sidebar toggle) — one bump per settle, so a single fit.
    const cr = containerRef.current
    if (!cr || cr.clientHeight === 0 || cr.clientWidth === 0) return
    cached.fitAddon.fit()
  }, [resizeKey, terminalId])

  useEffect(() => {
    const cached = terminalCache.get(terminalId)
    if (cached) {
      if (cached.term.options.fontSize !== settings.fontSize) {
        cached.term.options.fontSize = settings.fontSize
      }
      if (cached.term.options.cursorStyle !== settings.cursorStyle) {
        cached.term.options.cursorStyle = settings.cursorStyle
      }
      cached.term.options.theme = themedTerminalColors(settings.theme)
      
      requestAnimationFrame(() => {
        if (containerRef.current?.clientHeight && containerRef.current?.clientWidth) {
          cached.fitAddon.fit()
        }
      })
    }
  }, [settings.theme, settings.fontSize, settings.cursorStyle, terminalId])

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
        // Do NOT dispose here — disposing wipes the freshly-written message and
        // the pane's DOM. The terminal stays visible (like VS Code) until the
        // user closes it; removeTerminal/removeWorkspace dispose it properly.
      }
    })
    return cleanup
  }, [terminalId])

  useEffect(() => {
    const cleanup = window.electronAPI.terminal.onError((id, message) => {
      if (id !== terminalId) return
      const cached = terminalCache.get(id)
      if (cached && cached.term.element) {
        cached.term.write(`\r\n\x1b[91m[Terminal error] ${message}\x1b[0m\r\n`)
      }
    })
    return cleanup
  }, [terminalId])

  // Ctrl/Cmd+F must open search even while the xterm helper-textarea has focus:
  // the textarea swallows keys before the document-level shortcut handler sees
  // them (which also bails on input/textarea targets). A capture-phase listener
  // on the terminal container fires first, so we take the chord before xterm.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack Ctrl+F while typing in the search box itself.
      if (e.target instanceof HTMLInputElement) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && focusedTerminalId === terminalId) {
        e.preventDefault()
        e.stopPropagation()
        setSearchOpen(true)
        setSearchQuery('')
        setSearchMatches(null)
      }
    }
    el.addEventListener('keydown', onKey, { capture: true })
    return () => el.removeEventListener('keydown', onKey, { capture: true })
  }, [terminalId, focusedTerminalId])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    focusTerminal(terminalId)
    const cached = terminalCache.get(terminalId)
    setHasSelection(!!cached?.term.getSelection())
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

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query)
    const cached = terminalCache.get(terminalId)
    if (!cached) return
    if (!query) {
      setSearchMatches(null)
      return
    }
    // addon-search 0.16 only exposes findNext/findPrevious (boolean return);
    // the old activeMatch/clearActiveMatch API no longer exists in this version.
    const found = cached.searchAddon.findNext(query)
    setSearchMatches(found ? { current: 1, total: 1 } : null)
  }, [terminalId])

  const handleSearchNext = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (!cached || !searchQuery) return
    cached.searchAddon.findNext(searchQuery)
  }, [terminalId, searchQuery])

  const handleSearchPrev = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (!cached || !searchQuery) return
    cached.searchAddon.findPrevious(searchQuery)
  }, [terminalId, searchQuery])

  const handleSearchClose = useCallback(() => {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchMatches(null)
    const cached = terminalCache.get(terminalId)
    if (cached) {
      cached.term.focus()
    }
  }, [terminalId])

  useEffect(() => {
    if (!searchOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleSearchClose()
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        if (e.shiftKey) handleSearchPrev()
        else handleSearchNext()
      }
    }
    document.addEventListener('keydown', handler)
    searchInputRef.current?.focus()
    return () => document.removeEventListener('keydown', handler)
  }, [searchOpen, handleSearchClose, handleSearchNext, handleSearchPrev])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'f' && focusedTerminalId === terminalId) {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [terminalId, focusedTerminalId])

  return (
    <>
      <div ref={containerRef} className="terminal-instance" onClick={() => focusTerminal(terminalId)} onContextMenu={handleContextMenu} onDragOver={handleDragOver} onDrop={handleDrop} />
      <div ref={scrollInfoRef} className="scrollback-indicator" style={{ display: 'none' }} />
      {searchOpen && (
        <div className="terminal-search-bar">
          <input
            ref={searchInputRef}
            className="terminal-search-input"
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            autoFocus
          />
          {searchMatches && (
            <span className="terminal-search-count">{searchMatches.current}/{searchMatches.total}</span>
          )}
          <button className="terminal-search-btn" onClick={handleSearchPrev} title="Previous (Shift+Enter)">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 7l3-4 3 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="terminal-search-btn" onClick={handleSearchNext} title="Next (Enter)">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 3l3 4 3-4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="terminal-search-btn terminal-search-close" onClick={handleSearchClose} title="Close (Esc)">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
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

