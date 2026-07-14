import { useEffect, useState } from 'react'
import { useWorkspaceStore } from '../store/workspaceStore'

export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose = () => window.electronAPI.window.close()
  const { workspaces, activeWorkspaceId, terminals } = useWorkspaceStore()
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)
  const activeTerminalCount = terminals.filter((t) => t.workspaceId === activeWorkspaceId).length

  const [clock, setClock] = useState(() => {
    const now = new Date()
    return now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  })

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date()
      setClock(now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }))
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="titlebar">
      <div className="titlebar-drag">
        <div className="titlebar-controls">
          <button className="win-btn win-close" onClick={handleClose} aria-label="Close">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="M3 3l4 4M7 3l-4 4" strokeWidth="1.15" strokeLinecap="round" /></svg>
          </button>
          <button className="win-btn win-minimize" onClick={handleMinimize} aria-label="Minimize">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 5h5" strokeWidth="1.15" strokeLinecap="round" /></svg>
          </button>
          <button className="win-btn win-maximize" onClick={handleMaximize} aria-label="Maximize">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="M5 2.5v5M2.5 5h5" strokeWidth="1.15" strokeLinecap="round" /></svg>
          </button>
        </div>
        <span className="titlebar-title">Alpha Workspace</span>
        {activeWorkspace && (
          <div className="titlebar-workspace-pill">
            <span className="pill-dot" />
            <span>{activeWorkspace.name}</span>
            {activeTerminalCount > 0 && (
              <span className="pill-terminal-count">{activeTerminalCount}</span>
            )}
          </div>
        )}
        <div className="titlebar-clock">{clock}</div>
      </div>
    </div>
  )
}
