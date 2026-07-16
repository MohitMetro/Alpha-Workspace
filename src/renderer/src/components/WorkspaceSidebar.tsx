import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'
import { Workspace } from '../types'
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

export default function WorkspaceSidebar({ open, onToggle, onNewWorkspace, onDeleteWorkspace, onOpenSettings, width, onResize, onResizeStart, onResizeEnd, explorerWorkspaceId, onToggleExplorer }: SidebarProps) {
  const { workspaces, activeWorkspaceId, renameWorkspace, setActiveWorkspace } =
    useWorkspaceStore(useShallow((s) => ({
      workspaces: s.workspaces,
      activeWorkspaceId: s.activeWorkspaceId,
      renameWorkspace: s.renameWorkspace,
      setActiveWorkspace: s.setActiveWorkspace
    })))

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [ctxMenu, setCtxMenu] = useState<{ wsId: string; x: number; y: number } | null>(null)
  const [groupInputWsId, setGroupInputWsId] = useState<string | null>(null)
  const [groupInputVal, setGroupInputVal] = useState('')
  const updateWorkspace = useWorkspaceStore((s) => s.updateWorkspace)

  const grouped = useMemo(() => {
    const groups = new Map<string, Workspace[]>()
    for (const ws of workspaces) {
      const g = ws.group || ''
      const list = groups.get(g) || []
      list.push(ws)
      groups.set(g, list)
    }
    return groups
  }, [workspaces])

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })
  }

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

  // Width is driven by the --sidebar-width CSS var (set on .app-body from
  // state, and written directly to the DOM during a resize drag). We
  // deliberately do NOT set an inline width on the sidebar: an inline style
  // would override the CSS var and freeze the live drag — the sidebar would
  // only jump to the new width on mouse-up instead of tracking the cursor.
  return (
    <div className={`sidebar${!open ? ' closed' : ''}`}>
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
        {Array.from(grouped.entries()).map(([group, items]) => (
          <div key={group || '__ungrouped'}>
            {group && (
              <button
                className="sidebar-group-toggle"
                onClick={() => toggleGroup(group)}
              >
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none" style={{ transform: collapsedGroups.has(group) ? 'rotate(-90deg)' : 'none', transition: 'transform 0.15s' }}>
                  <path d="M2 3l2 2 2-2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{group}</span>
              </button>
            )}
            {(group || !collapsedGroups.has(group)) && items.map((ws) => (
          <div
            key={ws.id}
            className={`workspace-item${ws.id === activeWorkspaceId ? ' active' : ''}`}
            onClick={() => setActiveWorkspace(ws.id)}
            onDoubleClick={() => handleDoubleClick(ws)}
            onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ wsId: ws.id, x: e.clientX, y: e.clientY }) }}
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
        </div>
        ))}
        {workspaces.length === 0 && (
          <div className="sidebar-empty">
            No workspaces yet<br />Click <strong>+ New Workspace</strong> below
          </div>
        )}
      </div>

      {ctxMenu && (
        <div
          className="explorer-context-menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onMouseLeave={() => setCtxMenu(null)}
        >
          <button
            className="explorer-context-item"
            onClick={() => {
              const ws = workspaces.find((w) => w.id === ctxMenu.wsId)
              setGroupInputWsId(ctxMenu.wsId)
              setGroupInputVal(ws?.group || '')
              setCtxMenu(null)
            }}
          >
            Set Group...
          </button>
          <button
            className="explorer-context-item"
            onClick={() => {
              updateWorkspace(ctxMenu.wsId, { group: undefined })
              setCtxMenu(null)
            }}
          >
            Remove from Group
          </button>
        </div>
      )}

      {groupInputWsId && (
        <div className="explorer-context-menu" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
          <div style={{ padding: '6px 12px', color: 'var(--label-secondary)', fontSize: 'var(--text-caption)' }}>Group name:</div>
          <input
            className="file-create-input"
            style={{ margin: '0 8px 8px', width: 'calc(100% - 16px)' }}
            value={groupInputVal}
            autoFocus
            onChange={(e) => setGroupInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                updateWorkspace(groupInputWsId, { group: groupInputVal.trim() || undefined })
                setGroupInputWsId(null)
              } else if (e.key === 'Escape') {
                setGroupInputWsId(null)
              }
            }}
          />
        </div>
      )}

      <div className="sidebar-bottom-bar">
        <button
          className="sidebar-new-btn"
          onClick={onNewWorkspace}
          title={`New workspace (${isMac ? '⌘N' : 'Ctrl+N'})`}
        >
          <svg width="12" height="12" viewBox="0 0 11 11" fill="none">
            <path d="M5.5 1v9M1 5.5h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="sidebar-new-btn-label">New Workspace</span>
        </button>
        {activeWorkspaceId && (
          <button
            className="sidebar-settings-btn"
            onClick={async () => {
              const ws = workspaces.find((w) => w.id === activeWorkspaceId)
              if (!ws) return
              const json = await window.electronAPI.workspaceExport.export(ws.id)
              const blob = new Blob([json], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `${ws.name.replace(/\s+/g, '-').toLowerCase()}.json`
              a.click()
              URL.revokeObjectURL(url)
            }}
            title="Export workspace"
            aria-label="Export workspace"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
        )}
        <button
          className="sidebar-settings-btn"
          onClick={async () => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = '.json'
            input.onchange = async () => {
              const file = input.files?.[0]
              if (!file) return
              const text = await file.text()
              await window.electronAPI.workspaceExport.import(text)
              const { loadWorkspaces } = useWorkspaceStore.getState()
              loadWorkspaces()
            }
            input.click()
          }}
          title="Import workspace"
          aria-label="Import workspace"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
        </button>
        <button
          className="sidebar-settings-btn"
          onClick={onOpenSettings}
          title={`Settings (${isMac ? '⌘,' : 'Ctrl+,'})`}
          aria-label="Settings"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </button>
      </div>
    </div>
  )
}
