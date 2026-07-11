import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { useWorkspaceStore } from '../store/workspaceStore'
import '@xterm/xterm/css/xterm.css'

interface TerminalPaneProps {
  terminalId: string
  visible: boolean
}

export default function TerminalPane({ terminalId, visible }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<{ term: Terminal; fitAddon: FitAddon } | null>(null)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout>>()

  const terminals = useWorkspaceStore((s) => s.terminals)
  const terminal = terminals.find((t) => t.id === terminalId)
  const workspaceId = terminal?.workspaceId ?? ''

  useEffect(() => {
    if (!containerRef.current || !workspaceId) return

    const container = containerRef.current

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontSize: 12,
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", "Consolas", monospace',
      theme: {
        background: '#0e0e0e',
        foreground: '#e8e4df',
        cursor: '#7c5cfc',
        cursorAccent: '#0e0e0e',
        selectionBackground: '#7c5cfc',
        selectionForeground: '#0e0e0e',
        black: '#2a2a2a',
        red: '#ff6b9d',
        green: '#50c878',
        yellow: '#e0af68',
        blue: '#7c5cfc',
        magenta: '#c084fc',
        cyan: '#4fc9f0',
        white: '#c8c4bf',
        brightBlack: '#505050',
        brightRed: '#ff6b9d',
        brightGreen: '#50c878',
        brightYellow: '#e0af68',
        brightBlue: '#7c5cfc',
        brightMagenta: '#c084fc',
        brightCyan: '#4fc9f0',
        brightWhite: '#f0eee9'
      },
      allowTransparency: true
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)

    const doFit = () => {
      if (container.clientHeight > 0 && container.clientWidth > 0) {
        fitAddon.fit()
      }
    }

    doFit()
    requestAnimationFrame(() => doFit())

    term.onData((data) => {
      window.electronAPI.terminal.write(terminalId, data)
    })

    term.onResize(({ cols, rows }) => {
      window.electronAPI.terminal.resize(terminalId, cols, rows)
    })

    termRef.current = { term, fitAddon }

    const resizeObserver = new ResizeObserver(() => {
      doFit()
    })
    resizeObserver.observe(container)

    window.electronAPI.terminal.create(workspaceId, terminalId)

    const cleanupData = window.electronAPI.terminal.onData((id, data) => {
      if (id === terminalId) term.write(data)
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
      resizeObserver.disconnect()
      term.dispose()
      termRef.current = null
    }
  }, [terminalId, workspaceId])

  useEffect(() => {
    if (visible && termRef.current) {
      let attempts = 0
      const tryFit = () => {
        const cr = containerRef.current
        if (!cr || !termRef.current) return
        if (cr.clientHeight > 0 && cr.clientWidth > 0) {
          termRef.current.fitAddon.fit()
          termRef.current.term.focus()
        } else if (attempts < 10) {
          attempts++
          setTimeout(tryFit, 50)
        }
      }
      requestAnimationFrame(() => tryFit())
    }
  }, [visible])

  return <div ref={containerRef} className="terminal-instance" />
}
