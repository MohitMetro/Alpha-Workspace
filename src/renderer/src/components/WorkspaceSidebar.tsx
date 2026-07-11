import { useState, useRef, useEffect } from 'react'
import { useWorkspaceStore } from '../store/workspaceStore'

export default function WorkspaceSidebar() {
  const { workspaces, activeWorkspaceId, addWorkspace, removeWorkspace, renameWorkspace, setActiveWorkspace } =
    useWorkspaceStore()
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const editRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus()
      editRef.current.select()
    }
  }, [editingId])

  const handleAdd = async () => {
    if (adding) {
      const name = newName.trim()
      if (name) {
        await addWorkspace(name)
      }
      setNewName('')
      setAdding(false)
    } else {
      setAdding(true)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAdd()
    } else if (e.key === 'Escape') {
      setAdding(false)
      setNewName('')
    }
  }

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
    <div className="sidebar">
      <div className="sidebar-header">
        <span>Workspaces</span>
        <button onClick={handleAdd} title="Add workspace">
          +
        </button>
      </div>
      {adding && (
        <div className="sidebar-input">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => { setAdding(false); setNewName('') }}
            placeholder="Workspace name..."
          />
        </div>
      )}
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
              onClick={(e) => { e.stopPropagation(); removeWorkspace(ws.id) }}
              title="Delete workspace"
            >
              ×
            </button>
          </div>
        ))}
        {workspaces.length === 0 && !adding && (
          <div style={{ padding: '24px 16px', color: '#50506b', fontSize: 11, textAlign: 'center' }}>
            No workspaces yet<br />Click + to create one
          </div>
        )}
      </div>
    </div>
  )
}
