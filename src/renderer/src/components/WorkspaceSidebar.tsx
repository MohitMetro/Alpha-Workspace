import { useState, useRef, useEffect } from 'react'
import { useWorkspaceStore } from '../store/workspaceStore'
import Logo from './Logo'

interface SidebarProps {
  open: boolean
  onToggle: () => void
  onNewWorkspace: () => void
  onDeleteWorkspace: (id: string) => void
}

export default function WorkspaceSidebar({ open, onToggle, onNewWorkspace, onDeleteWorkspace }: SidebarProps) {
  const { workspaces, activeWorkspaceId, renameWorkspace, setActiveWorkspace } =
    useWorkspaceStore()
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
    <div className={`sidebar${!open ? ' closed' : ''}`}>
      <div className="sidebar-header">
        <div className="logo-wrapper">
          <Logo size={20} />
          <span className="sidebar-title">Alpha Workspace</span>
        </div>
        <button className="sidebar-toggle" onClick={onToggle} title="Toggle sidebar">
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
            No workspaces yet<br />Click + to create one
          </div>
        )}
      </div>
      <div className="sidebar-bottom-bar">
        <button onClick={onNewWorkspace} title="New workspace">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M5 1v8M1 5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          New Workspace
        </button>
      </div>
    </div>
  )
}
