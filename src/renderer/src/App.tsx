import { useCallback, useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from './store/workspaceStore'
import WorkspaceSidebar from './components/WorkspaceSidebar'
import TerminalTabs from './components/TerminalTabs'
import SplitView from './components/SplitView'
import TitleBar from './components/TitleBar'
import Logo from './components/Logo'
import { ToastProvider, useToast } from './components/Toast'
import ConfirmDialog from './components/ConfirmDialog'
import SettingsDialog from './components/SettingsDialog'
import FileExplorer from './components/FileExplorer'
import ErrorBoundary from './components/ErrorBoundary'

function AppContent() {
  const { loadWorkspaces, workspaces, activeWorkspaceId, addTerminal, addWorkspace, removeWorkspace, loading, settings, setActiveWorkspace } = useWorkspaceStore(useShallow((s) => ({
    loadWorkspaces: s.loadWorkspaces,
    workspaces: s.workspaces,
    activeWorkspaceId: s.activeWorkspaceId,
    addTerminal: s.addTerminal,
    addWorkspace: s.addWorkspace,
    removeWorkspace: s.removeWorkspace,
    loading: s.loading,
    settings: s.settings,
    setActiveWorkspace: s.setActiveWorkspace
  })))
  const layout = useWorkspaceStore((s) => activeWorkspaceId ? s.layouts[activeWorkspaceId] : undefined)
  const { addToast } = useToast()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [barVisible, setBarVisible] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try { return parseInt(localStorage.getItem('alpha-sidebar-width') || '240', 10) }
    catch { return 240 }
  })
  const [isResizing, setIsResizing] = useState(false)
  const appBodyRef = useRef<HTMLDivElement>(null)
  const pendingSidebarWidthRef = useRef(sidebarWidth)
  const [showSettings, setShowSettings] = useState(false)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPath, setNewPath] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [explorerWorkspaceId, setExplorerWorkspaceId] = useState<string | null>(null)

  useEffect(() => {
    loadWorkspaces()
  }, [loadWorkspaces])

  useEffect(() => {
    if (!sidebarOpen) {
      setBarVisible(true)
    } else {
      setBarVisible(false)
    }
  }, [sidebarOpen])

  // Keep the open file explorer following the active workspace.
  useEffect(() => {
    if (explorerWorkspaceId) setExplorerWorkspaceId(activeWorkspaceId)
  }, [activeWorkspaceId])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const state = useWorkspaceStore.getState()
      if (e.key === 'n' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setShowCreateForm(true)
      }
      if (e.key === 'w' && (e.ctrlKey || e.metaKey) && activeWorkspaceId) {
        e.preventDefault()
        const focusedId = state.focusedTerminalId
        if (focusedId) {
          state.removeTerminal(focusedId)
        } else {
          const lastTerminal = state.terminals.filter((t) => t.workspaceId === activeWorkspaceId).pop()
          if (lastTerminal) state.removeTerminal(lastTerminal.id)
        }
      }
      if (e.key === '`' && (e.ctrlKey || e.metaKey) && activeWorkspaceId) {
        e.preventDefault()
        addTerminal(activeWorkspaceId)
      }
      if (e.key === '\\' && e.ctrlKey) {
        e.preventDefault()
        setSidebarOpen((v) => !v)
      }
      if (e.shiftKey && (e.ctrlKey || e.metaKey)) {
        if (e.key === 'H' || e.key === 'h') {
          e.preventDefault()
          state.splitFocusedPane('h')
        }
        if (e.key === 'V' || e.key === 'v') {
          e.preventDefault()
          state.splitFocusedPane('v')
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          state.focusAdjacentPane('next')
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          state.focusAdjacentPane('prev')
        }
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [activeWorkspaceId, addTerminal])

  // During an active drag, write the width straight to the DOM (the CSS var
  // the sidebar reads) instead of going through React state. This avoids
  // re-rendering the entire app tree — and a synchronous localStorage write —
  // on every mousemove, which is what made resizing feel laggy. State and
  // persistence are committed once when the drag ends.
  const handleSidebarResize = useCallback((width: number) => {
    pendingSidebarWidthRef.current = width
    appBodyRef.current?.style.setProperty('--sidebar-width', `${width}px`)
  }, [])

  const handleSidebarResizeStart = useCallback(() => {
    pendingSidebarWidthRef.current = sidebarWidth
    setIsResizing(true)
  }, [sidebarWidth])

  const handleSidebarResizeEnd = useCallback(() => {
    setIsResizing(false)
    const width = pendingSidebarWidthRef.current
    setSidebarWidth(width)
    try { localStorage.setItem('alpha-sidebar-width', String(width)) } catch {}
  }, [])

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
    ctx.font = 'bold 36px "Inter Variable", Inter, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('α', 32, 46)
    window.electronAPI.app.setIcon(canvas.toDataURL('image/png'))
  }, [])

  useEffect(() => {
    document.body.className = `theme-${settings.theme}`
    const opacityValue = settings.opacity !== undefined ? settings.opacity / 100 : 1.0
    document.documentElement.style.setProperty('--window-opacity', String(opacityValue))
  }, [settings.theme, settings.opacity])

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)
  const hasLayout = !!layout
  const explorerWs = explorerWorkspaceId ? workspaces.find((w) => w.id === explorerWorkspaceId) : null

  const handleBrowse = async () => {
    const dir = await window.electronAPI.dialog.selectDirectory()
    if (dir) setNewPath(dir)
  }

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const name = newName.trim()
    if (!name) return
    try {
      await addWorkspace(name, newPath || undefined)
      setNewName('')
      setNewPath('')
      setCreateError(null)
      setShowCreateForm(false)
      addToast(`Workspace "${name}" created`, 'success')
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create workspace')
    }
  }

  const handleCancelCreate = () => {
    setNewName('')
    setNewPath('')
    setShowCreateForm(false)
  }

  const handleRequestDelete = (id: string) => {
    setConfirmDelete(id)
  }

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    const ws = workspaces.find((w) => w.id === confirmDelete)
    try {
      await removeWorkspace(confirmDelete)
      if (ws) addToast(`Workspace "${ws.name}" deleted`, 'info')
    } catch {
      addToast('Failed to delete workspace', 'error')
    }
    setConfirmDelete(null)
  }

  return (
    <>
      <div className="app-layout">
        <TitleBar />
        <div ref={appBodyRef} className="app-body" style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties} data-resizing={isResizing || undefined}>
            <WorkspaceSidebar
              open={sidebarOpen}
              onToggle={() => setSidebarOpen((v) => !v)}
              onNewWorkspace={() => setShowCreateForm(true)}
              onDeleteWorkspace={handleRequestDelete}
              onOpenSettings={() => setShowSettings(true)}
              width={sidebarWidth}
              onResize={handleSidebarResize}
              onResizeStart={handleSidebarResizeStart}
              onResizeEnd={handleSidebarResizeEnd}
              explorerWorkspaceId={explorerWorkspaceId}
              onToggleExplorer={(id) => { setActiveWorkspace(id); setExplorerWorkspaceId((cur) => (cur === id ? null : id)) }}
              onSelectWorkspace={(id) => { setActiveWorkspace(id); setExplorerWorkspaceId((prev) => prev ? id : prev) }}
            />
            {barVisible && (
              <button className={`sidebar-collapsed-bar${sidebarOpen ? ' closing' : ''}`} onClick={() => setSidebarOpen(true)} title="Show sidebar" aria-label="Show sidebar">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            <div className={`explorer-container${explorerWs ? ' open' : ''}`}>
              {explorerWs && (
                <FileExplorer
                  key={explorerWorkspaceId}
                  workspaceId={explorerWs.id}
                  workspaceName={explorerWs.name}
                  directory={explorerWs.directory}
                  onClose={() => setExplorerWorkspaceId(null)}
                />
              )}
            </div>
            <div className={`main-area${sidebarOpen ? '' : ' expanded'}`}>
              {showCreateForm ? (
                <div className="empty-state">
                  <div className="create-card" style={{ zIndex: 1 }}>
                    <div className="create-card-header">
                      <div className="create-card-icon">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                          <line x1="12" y1="11" x2="12" y2="17" />
                          <line x1="9" y1="14" x2="15" y2="14" />
                        </svg>
                      </div>
                      <h2>New Workspace</h2>
                      <p>Give your workspace a name and an optional project directory to set up the environment.</p>
                    </div>
                    <form id="create-workspace-form" className="create-form" onSubmit={handleCreate}>
                      <div className="create-form-field">
                        <span className="create-form-label">Workspace Name</span>
                        <input
                          autoFocus
                          className="create-form-input"
                          value={newName}
                          onChange={(e) => { setNewName(e.target.value); setCreateError(null) }}
                          placeholder="e.g. My Project"
                        />
                      </div>
                      <div className="create-form-field">
                        <span className="create-form-label">Project Path</span>
                        <div className="create-path-row">
                          <input
                            className="create-form-input create-path-input"
                            value={newPath}
                            onChange={(e) => setNewPath(e.target.value)}
                            placeholder="Choose a folder (optional)"
                          />
                          <button type="button" className="create-browse-btn" onClick={handleBrowse}>
                            Browse
                          </button>
                        </div>
                      </div>
                      {createError && <div className="create-error">{createError}</div>}
                    </form>
                    <div className="create-actions">
                      <button type="button" className="create-cancel-btn" onClick={handleCancelCreate}>
                        Cancel
                      </button>
                      <button type="submit" form="create-workspace-form" className="create-btn" disabled={!newName.trim()}>
                        Create Workspace
                      </button>
                    </div>
                  </div>
                </div>
              ) : !activeWorkspace ? (
                <div className="empty-state">
                  <div className="welcome-logo" style={{ zIndex: 1 }}>
                    <Logo size={64} />
                  </div>
                  <h2 style={{ zIndex: 1 }}>Alpha Workspace</h2>
                  <p className="empty-subtitle" style={{ zIndex: 1 }}>A next-gen terminal workspace manager.<br />Create your first workspace to get started.</p>
                  <p className="empty-credit" style={{ zIndex: 1 }}>Created By Depender</p>
                  <button className="cyber-btn" onClick={() => setShowCreateForm(true)} style={{ zIndex: 1 }}>Create Workspace</button>
                </div>
              ) : !hasLayout ? (
                <div className="empty-state">
                  <div className="icon" style={{ zIndex: 1 }}>&gt;_</div>
                  <h2 style={{ zIndex: 1 }}>{activeWorkspace.name}</h2>
                  <p className="empty-subtitle" style={{ zIndex: 1 }}>No terminals open yet.<br />Open one to start working.</p>
                  <button className="cyber-btn" onClick={() => activeWorkspaceId && addTerminal(activeWorkspaceId)} style={{ zIndex: 1 }}>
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
        </div>
        {loading && (
          <div className="loading-overlay">
            <div className="loading-spinner" />
          </div>
        )}
        <ConfirmDialog
          open={!!confirmDelete}
          title="Delete Workspace"
          message={`Are you sure you want to delete "${workspaces.find((w) => w.id === confirmDelete)?.name ?? ''}"? This action cannot be undone.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDelete(null)}
        />
        <SettingsDialog 
          open={showSettings} 
          onClose={() => setShowSettings(false)} 
        />
      </>
    )
  }

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ErrorBoundary>
  )
}
