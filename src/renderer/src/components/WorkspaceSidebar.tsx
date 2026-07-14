import { useState, useRef, useEffect, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'
import Logo from './Logo'

interface SidebarProps {
  open: boolean
  onToggle: () => void
  onNewWorkspace: () => void
  onDeleteWorkspace: (id: string) => void
  onOpenSettings: () => void
  width: number
  onResize: (width: number) => void
  onResizeStart: () => void
  onResizeEnd: () => void
  explorerWorkspaceId: string | null
  onToggleExplorer: (id: string) => void
}

const FolderIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path
      d="M1 3.5C1 2.67 1.67 2 2.5 2H4.5L5.5 3H9.5C10.33 3 11 3.67 11 4.5V8.5C11 9.33 10.33 10 9.5 10H2.5C1.67 10 1 9.33 1 8.5V3.5Z"
      fill="currentColor"
      opacity="0.7"
    />
  </svg>
)

const MIN_SIDEBAR_WIDTH = 160
const MAX_SIDEBAR_WIDTH = 500

const isMac = typeof window !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent)

function useUptime() {
  const [uptime, setUptime] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const id = setInterval(() => setUptime(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(id)
  }, [])
  const h = Math.floor(uptime / 3600)
  const m = Math.floor((uptime % 3600) / 60)
  const s = uptime % 60
  return h > 0
    ? `${h}h ${String(m).padStart(2, '0')}m`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function WorkspaceSidebar({ open, onToggle, onNewWorkspace, onDeleteWorkspace, onOpenSettings, width, onResize, onResizeStart, onResizeEnd, explorerWorkspaceId, onToggleExplorer }: SidebarProps) {
  const { workspaces, activeWorkspaceId, terminals, renameWorkspace, setActiveWorkspace } =
    useWorkspaceStore(useShallow((s) => ({
      workspaces: s.workspaces,
      activeWorkspaceId: s.activeWorkspaceId,
      terminals: s.terminals,
      renameWorkspace: s.renameWorkspace,
      setActiveWorkspace: s.setActiveWorkspace
    })))

  const activeTerminalCount = terminals.filter((t) => t.workspaceId === activeWorkspaceId).length
  const uptime = useUptime()

  const resizeCleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      if (resizeCleanupRef.current) resizeCleanupRef.current()
    }
  }, [])

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    onResizeStart()

    const onMouseMove = (e: MouseEvent) => {
      const newWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, startWidth + e.clientX - startX))
      onResize(newWidth)
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      resizeCleanupRef.current = null
      onResizeEnd()
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    resizeCleanupRef.current = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [width, onResize, onResizeStart, onResizeEnd])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const editRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus()
      editRef.current.select()
    }
  }, [editingId])

  const handleDoubleClick = (ws: { id: string; name: string }) => {
    setEditingId(ws.id)
    setEditName(ws.name)
  }

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      finishEdit()
    } else if (e.key === 'Escape') {
      setEditingId(null)
    }
  }

  const finishEdit = async () => {
    const id = editingId
    const name = editName.trim()
    setEditingId(null)
    if (id && name) {
      await renameWorkspace(id, name)
    }
  }

  return (
    <div className={`sidebar${!open ? ' closed' : ''}`} style={{ width, minWidth: width }}>
      {open && <div className="sidebar-resize-handle" onMouseDown={handleResizeMouseDown} />}
      <div className="sidebar-header">
        <div className="logo-wrapper">
          <Logo size={20} />
          <span className="sidebar-title">Alpha Workspace</span>
        </div>
        <button className="sidebar-toggle" onClick={onToggle} title={`Toggle sidebar (${isMac ? '⌃\\' : 'Ctrl+\\'})`}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 3L5 7l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <div className="sidebar-section-label">
        <span>Workspaces</span>
        {workspaces.length > 0 && <span className="sidebar-count-badge">{workspaces.length}</span>}
      </div>
      <div className="sidebar-list">
        {workspaces.map((ws) => (
          <div
            key={ws.id}
            className={`workspace-item${ws.id === activeWorkspaceId ? ' active' : ''}`}
            onClick={() => setActiveWorkspace(ws.id)}
            onDoubleClick={() => handleDoubleClick(ws)}
          >
            <span className="ws-icon">
              <FolderIcon />
            </span>
            {editingId === ws.id ? (
              <input
                ref={editRef}
                className="workspace-edit-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={handleEditKeyDown}
                onBlur={finishEdit}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="name">{ws.name}</span>
            )}
            {ws.hasProjectPath && (
              <button
                className={`explorer-toggle-btn${explorerWorkspaceId === ws.id ? ' active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleExplorer(ws.id)
                }}
                title="Toggle File Explorer"
                aria-label="Toggle File Explorer"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                </svg>
              </button>
            )}
            <button
              className="delete-btn"
              aria-label="Delete workspace"
              onClick={(e) => { e.stopPropagation(); onDeleteWorkspace(ws.id) }}
              title="Delete workspace"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        ))}
        {workspaces.length === 0 && (
          <div className="sidebar-empty">
            No workspaces yet<br />Click <strong>+ New Workspace</strong> below
          </div>
        )}
      </div>

      {/* ─── Telemetry Status Deck ─── */}
      <div className="sidebar-telemetry-deck">
        <div className="telemetry-row">
          <div className="telemetry-cell">
            <span className="telemetry-label">SESSION</span>
            <span className="telemetry-value telemetry-mono">{uptime}</span>
          </div>
          <div className="telemetry-divider" />
          <div className="telemetry-cell">
            <span className="telemetry-label">TERMS</span>
            <span className="telemetry-value">{activeTerminalCount}</span>
          </div>
          <div className="telemetry-divider" />
          <div className="telemetry-cell">
            <span className="telemetry-label">WS</span>
            <span className="telemetry-value">{workspaces.length}</span>
          </div>
        </div>
        <div className="telemetry-status-bar">
          <span className="telemetry-status-dot" />
          <span className="telemetry-status-text">OPERATIONAL</span>
        </div>
      </div>

      <div className="sidebar-bottom-bar">
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={onNewWorkspace} title={`New workspace (${isMac ? '⌘N' : 'Ctrl+N'})`} style={{ flex: 1, padding: '7px' }}>
            <svg width="12" height="12" viewBox="0 0 11 11" fill="none">
               <path d="M5.5 1v9M1 5.5h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <button onClick={onOpenSettings} title={`Settings (${isMac ? '⌘,' : 'Ctrl+,'})`} style={{ flex: 1, padding: '7px' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
        </div>
        <div className="sidebar-kbd-hints">
          <span className="sidebar-kbd-hint-item">
            <span className="kbd-hint">{isMac ? '⌘N' : 'Ctrl+N'}</span>
            <span style={{ fontSize: 9, color: 'var(--label-quaternary)' }}>new</span>
          </span>
          <span className="sidebar-kbd-hint-item">
            <span className="kbd-hint">{isMac ? '⌃\\' : 'Ctrl+\\'}</span>
            <span style={{ fontSize: 9, color: 'var(--label-quaternary)' }}>toggle</span>
          </span>
        </div>
      </div>
    </div>
  )
}
