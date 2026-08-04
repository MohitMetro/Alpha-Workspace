import { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { useWorkspaceStore } from '../store/workspaceStore'
import { XTERM_THEMES } from '../themes'
import '@xterm/xterm/css/xterm.css'

interface TerminalPaneProps {
  terminalId: string
  visible: boolean
  resizeKey?: number
}

const terminalCache = new Map<string, { term: Terminal; fitAddon: FitAddon; searchAddon: SearchAddon }>()

export function disposeTerminal(terminalId: string) {
  const cached = terminalCache.get(terminalId)
  if (cached) {
    try {
      cached.term.dispose()
    } catch {}
    terminalCache.delete(terminalId)
  }
}

// A single app-wide exit listener so cached xterm instances are always disposed
// even after their pane unmounts (closing a tab kills the PTY, whose exit event
// arrives after the per-pane listener is gone — without this, the cache leaked
// one Terminal + DOM element per closed terminal).
let globalExitListenerReady = false
function ensureGlobalExitListener() {
  if (globalExitListenerReady) return
  globalExitListenerReady = true
  window.electronAPI.terminal.onExit((id, exitCode) => {
    const cached = terminalCache.get(id)
    if (cached && cached.term.element) {
      cached.term.write(`\r\n\x1b[90m[Process exited with code ${exitCode}]\x1b[0m\r\n`)
    }
    disposeTerminal(id)
  })
}
ensureGlobalExitListener()

// @xterm/addon-search v0.16+ only reports match counts via onDidChangeResults
// when decorations are enabled, so build theme-aware highlight decorations.
function buildSearchOptions(term: Terminal) {
  const theme = term.options.theme
  const accent = typeof theme?.cursor === 'string' ? theme.cursor : '#7c3aed'
  return {
    decorations: {
      matchBackground: typeof theme?.selectionBackground === 'string' ? theme.selectionBackground : 'rgba(128,128,128,0.25)',
      matchBorder: 'rgba(128,128,128,0.45)',
      matchOverviewRuler: 'rgba(128,128,128,0.7)',
      activeMatchBackground: accent,
      activeMatchBorder: accent,
      activeMatchColorOverviewRuler: accent
    }
  }
}

export default function TerminalPane({ terminalId, visible, resizeKey }: TerminalPaneProps) {

  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<{ term: Terminal; fitAddon: FitAddon; searchAddon: SearchAddon } | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)
  const [hasSelection, setHasSelection] = useState(false)
  const [scrollInfo, setScrollInfo] = useState<{ cursor: number; total: number } | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMatches, setSearchMatches] = useState<{ current: number; total: number } | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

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
    let searchResultsSub: { dispose: () => void } | undefined

    if (!cached) {
        const term = new Terminal({
        cursorBlink: true,
        cursorStyle: settings.cursorStyle || 'bar',
        cursorWidth: 2,
        rightClickSelectsWord: false,
        fontSize: settings.fontSize || 13,
        lineHeight: 1.4,
        fontWeight: '400',
        fontFamily: "'JetBrains Mono Variable', 'JetBrains Mono', 'SF Mono', 'Cascadia Code', ui-monospace, monospace",
        theme: XTERM_THEMES[settings.theme],
        allowTransparency: true
      })

      const fitAddon = new FitAddon()
      const searchAddon = new SearchAddon()
      term.loadAddon(fitAddon)
      term.loadAddon(searchAddon)
      term.open(container)

      term.onData((data) => {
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
      term.onScroll(() => {
        if (scrollRaf) return
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0
          const buffer = term.buffer.active
          const cursor = buffer.baseY + buffer.cursorY
          const total = buffer.length
          setScrollInfo(cursor < total - 1 ? { cursor, total } : null)
        })
      })

      term.onResize(({ cols, rows }) => {
        window.electronAPI.terminal.resize(terminalId, cols, rows)
      })

      cached = { term, fitAddon, searchAddon }
      terminalCache.set(terminalId, cached)

      // Real match counts from the addon (fires when decorations are enabled).
      searchResultsSub = searchAddon.onDidChangeResults(({ resultIndex, resultCount }) => {
        setSearchMatches(resultIndex >= 0 && resultCount > 0 ? { current: resultIndex + 1, total: resultCount } : null)
      })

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
      searchResultsSub?.dispose()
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
      cached.term.options.theme = XTERM_THEMES[settings.theme]
      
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
    const cleanup = window.electronAPI.terminal.onError((id, message) => {
      if (id !== terminalId) return
      const cached = terminalCache.get(id)
      if (cached && cached.term.element) {
        cached.term.write(`\r\n\x1b[91m[Terminal error] ${message}\x1b[0m\r\n`)
      }
    })
    return cleanup
  }, [terminalId])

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
      cached.searchAddon.clearDecorations()
      setSearchMatches(null)
      return
    }
    cached.searchAddon.findNext(query, buildSearchOptions(cached.term))
  }, [terminalId])

  const handleSearchNext = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (!cached || !searchQuery) return
    cached.searchAddon.findNext(searchQuery, buildSearchOptions(cached.term))
  }, [terminalId, searchQuery])

  const handleSearchPrev = useCallback(() => {
    const cached = terminalCache.get(terminalId)
    if (!cached || !searchQuery) return
    cached.searchAddon.findPrevious(searchQuery, buildSearchOptions(cached.term))
  }, [terminalId, searchQuery])

  const handleSearchClose = useCallback(() => {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchMatches(null)
    const cached = terminalCache.get(terminalId)
    if (cached) {
      cached.searchAddon.clearDecorations()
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
      {scrollInfo && (
        <div className="scrollback-indicator" title={`${scrollInfo.cursor} / ${scrollInfo.total} lines`}>
          ↑ {scrollInfo.cursor} / {scrollInfo.total}
        </div>
      )}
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

