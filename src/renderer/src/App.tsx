import { useEffect, useState } from 'react'
import { useWorkspaceStore } from './store/workspaceStore'
import WorkspaceSidebar from './components/WorkspaceSidebar'
import TerminalTabs from './components/TerminalTabs'
import SplitView from './components/SplitView'
import Logo from './components/Logo'

export default function App() {
  const { loadWorkspaces, workspaces, activeWorkspaceId, addTerminal, addWorkspace } = useWorkspaceStore()
  const layout = useWorkspaceStore((s) => activeWorkspaceId ? s.layouts[activeWorkspaceId] : undefined)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPath, setNewPath] = useState('')

  useEffect(() => {
    loadWorkspaces()
  }, [loadWorkspaces])

  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = 64 * dpr
    canvas.height = 64 * dpr
    ctx.scale(dpr, dpr)
    const r = 16
    ctx.beginPath()
    ctx.moveTo(r, 0)
    ctx.lineTo(64 - r, 0)
    ctx.quadraticCurveTo(64, 0, 64, r)
    ctx.lineTo(64, 64 - r)
    ctx.quadraticCurveTo(64, 64, 64 - r, 64)
    ctx.lineTo(r, 64)
    ctx.quadraticCurveTo(0, 64, 0, 64 - r)
    ctx.lineTo(0, r)
    ctx.quadraticCurveTo(0, 0, r, 0)
    ctx.closePath()
    ctx.fillStyle = '#007aff'
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 36px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('α', 32, 46)
    window.electronAPI.app.setIcon(canvas.toDataURL('image/png'))
  }, [])

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)
  const hasLayout = !!layout

  const handleBrowse = async () => {
    const dir = await window.electronAPI.dialog.selectDirectory()
    if (dir) setNewPath(dir)
  }

  const handleCreate = async () => {
    const name = newName.trim()
    if (!name) return
    await addWorkspace(name, newPath || undefined)
    setNewName('')
    setNewPath('')
    setShowCreateForm(false)
  }

  const handleCancelCreate = () => {
    setNewName('')
    setNewPath('')
    setShowCreateForm(false)
  }

  return (
    <div className="app-layout">
      <WorkspaceSidebar
        open={sidebarOpen}
        onToggle={() => setSidebarOpen((v) => !v)}
        onNewWorkspace={() => setShowCreateForm(true)}
      />
      <div className={`main-area${sidebarOpen ? '' : ' expanded'}`}>
        {!sidebarOpen && (
          <button className="sidebar-reopen" onClick={() => setSidebarOpen(true)} title="Show sidebar">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {showCreateForm ? (
          <div className="empty-state">
            <h2>New Workspace</h2>
            <div className="create-form">
              <input
                autoFocus
                className="create-form-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Workspace name"
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
              <div className="create-path-row">
                <input
                  className="create-form-input create-path-input"
                  value={newPath}
                  onChange={(e) => setNewPath(e.target.value)}
                  placeholder="Project path (optional)"
                />
                <button className="create-browse-btn" onClick={handleBrowse}>
                  Browse
                </button>
              </div>
              <div className="create-actions">
                <button className="create-btn" onClick={handleCreate} disabled={!newName.trim()}>
                  Create Workspace
                </button>
                <button className="create-cancel-btn" onClick={handleCancelCreate}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : !activeWorkspace ? (
          <div className="empty-state">
            <Logo size={48} />
            <h2>Alpha Workspace</h2>
            <p>Create a workspace to get started</p>
          </div>
        ) : !hasLayout ? (
          <div className="empty-state">
            <div className="icon">&gt;_</div>
            <h2>{activeWorkspace.name}</h2>
            <p>No terminals open in this workspace</p>
            <button onClick={() => activeWorkspaceId && addTerminal(activeWorkspaceId)}>
              Open Terminal
            </button>
          </div>
        ) : (
          <>
            <TerminalTabs />
            <SplitView workspaceId={activeWorkspaceId!} />
          </>
        )}
      </div>
    </div>
  )
}
