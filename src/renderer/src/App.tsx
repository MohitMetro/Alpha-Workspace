import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from './store/workspaceStore'
import { useCssVars } from './hooks/useCssVars'
import { useSpotlight } from './hooks/useSpotlight'
import LetterGlitch from './components/LetterGlitch'
import ClickSpark from './components/ClickSpark'
import WorkspaceSidebar from './components/WorkspaceSidebar'
import TerminalTabs from './components/TerminalTabs'
import SplitView from './components/SplitView'
import AnimatedButton from './components/AnimatedButton'
import TitleBar from './components/TitleBar'
import Logo from './components/Logo'
import { ToastProvider, useToast } from './components/Toast'
import ConfirmDialog from './components/ConfirmDialog'
import SettingsDialog from './components/SettingsDialog'
import FileExplorer from './components/FileExplorer'
import ErrorBoundary from './components/ErrorBoundary'

function AppContent() {
  const {
    loadWorkspaces, workspaces, activeWorkspaceId, addTerminal, addWorkspace,
    removeWorkspace, loading, theme, opacity, hideTabBar, setActiveWorkspace
  } = useWorkspaceStore(useShallow((s) => ({
    loadWorkspaces: s.loadWorkspaces,
    workspaces: s.workspaces,
    activeWorkspaceId: s.activeWorkspaceId,
    addTerminal: s.addTerminal,
    addWorkspace: s.addWorkspace,
    removeWorkspace: s.removeWorkspace,
    loading: s.loading,
    // Only the fields App actually renders/reads — flattened to top-level
    // primitives. useShallow caches the previous selector result and compares
    // it shallowly; a nested object literal here is a NEW reference on every
    // call, which makes useShallow think the store changed forever and loop.
    theme: s.settings.theme,
    opacity: s.settings.opacity,
    hideTabBar: s.settings.hideTabBar,
    setActiveWorkspace: s.setActiveWorkspace
  })))
  const layout = useWorkspaceStore((s) => activeWorkspaceId ? s.layouts[activeWorkspaceId] : undefined)
  const { addToast } = useToast()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try { return parseInt(localStorage.getItem('alpha-sidebar-width') || '240', 10) }
    catch { return 240 }
  })
  const [isResizing, setIsResizing] = useState(false)
  const appBodyRef = useRef<HTMLDivElement>(null)
  const pendingSidebarWidthRef = useRef(sidebarWidth)
  const [showSettings, setShowSettings] = useState(false)
  // Stable identity — SettingsDialog's exit effect depends on onClose; an
  // inline arrow would churn on every AppContent re-render and could clear the
  // dialog's exit timer mid-animation, stranding the overlay.
  const handleCloseSettings = useCallback(() => setShowSettings(false), [])
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPath, setNewPath] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [explorerWorkspaceId, setExplorerWorkspaceId] = useState<string | null>(null)
  const [initError, setInitError] = useState<string | null>(null)

  useEffect(() => {
    loadWorkspaces().catch((err) => {
      setInitError(err instanceof Error ? err.message : 'Failed to load workspaces')
    })
  }, [loadWorkspaces])

  useEffect(() => {
    if (explorerWorkspaceId) setExplorerWorkspaceId(activeWorkspaceId)
  }, [activeWorkspaceId, explorerWorkspaceId])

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
    document.body.className = `theme-${theme}`
    const opacityValue = opacity !== undefined ? opacity / 100 : 1.0
    document.documentElement.style.setProperty('--window-opacity', String(opacityValue))
  }, [theme, opacity])

  // Ambient effects follow the active theme rather than hardcoding Neon Noir.
  const [accent, accent2, separator] = useCssVars(['--accent', '--accent-2', '--separator'], theme)
  const glitchColors = useMemo(
    () => [accent, accent2, separator, separator].filter(Boolean),
    [accent, accent2, separator]
  )
  const handleSpotlight = useSpotlight()

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)
  const hasLayout = !!layout
  const explorerWs = explorerWorkspaceId ? workspaces.find((w) => w.id === explorerWorkspaceId) : null

  const handleBrowse = useCallback(async () => {
    const dir = await window.electronAPI.dialog.selectDirectory()
    if (dir) setNewPath(dir)
  }, [])

  const handleCreate = useCallback(async (e?: React.FormEvent) => {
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
  }, [newName, newPath, addWorkspace, addToast])

  const handleCancelCreate = useCallback(() => {
    setNewName('')
    setNewPath('')
    setShowCreateForm(false)
  }, [])

  const handleRequestDelete = useCallback((id: string) => {
    setConfirmDelete(id)
  }, [])

  const handleConfirmDelete = useCallback(async () => {
    if (!confirmDelete) return
    const ws = workspaces.find((w) => w.id === confirmDelete)
    try {
      await removeWorkspace(confirmDelete)
      if (ws) addToast(`Workspace "${ws.name}" deleted`, 'info')
    } catch {
      addToast('Failed to delete workspace', 'error')
    }
    setConfirmDelete(null)
  }, [confirmDelete, workspaces, removeWorkspace, addToast])

  const handleToggleSidebar = useCallback(() => setSidebarOpen((v) => !v), [])


  // Only mounted on idle surfaces — never while terminals are live.
  const ambient = glitchColors.length > 0 && (
    <>
      <LetterGlitch colors={glitchColors} />
      <ClickSpark color={accent} />
    </>
  )

  return (
    <>
      <div className="aw-app">
        <TitleBar />
        <div ref={appBodyRef} className="aw-body" style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties} data-resizing={isResizing || undefined}>
          <WorkspaceSidebar
            open={sidebarOpen}
            onToggle={handleToggleSidebar}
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
          <button
            className={`aw-sidebar-unhide${!sidebarOpen ? ' visible' : ''}`}
            onClick={() => setSidebarOpen(true)}
            title="Show sidebar"
            aria-label="Show sidebar"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="9" y1="3" x2="9" y2="21" />
            </svg>
          </button>
          <div className={`aw-explorer-wrap${explorerWs ? ' open' : ''}`}>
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
          <div className={`aw-main${sidebarOpen ? '' : ' expanded'}`}>
            {showCreateForm ? (
              <div className="aw-empty glitch">
                {ambient}
                <div className="aw-create-card aw-spotlight" onMouseMove={handleSpotlight}>
                  <div className="aw-create-card-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      <line x1="12" y1="11" x2="12" y2="17" />
                      <line x1="9" y1="14" x2="15" y2="14" />
                    </svg>
                  </div>
                  <h2>New Workspace</h2>
                  <p className="aw-create-card-desc">Give your workspace a name and optional project folder to set up your environment.</p>
                  <form id="create-workspace-form" onSubmit={handleCreate}>
                    <div className="aw-form-field">
                      <label htmlFor="aw-ws-name" className="aw-form-label">Workspace Name</label>
                      <input
                        id="aw-ws-name"
                        autoFocus
                        className="aw-form-input"
                        value={newName}
                        onChange={(e) => { setNewName(e.target.value); setCreateError(null) }}
                        placeholder="e.g. Frontend App"
                      />
                    </div>
                    <div className="aw-form-field">
                      <label htmlFor="aw-ws-path" className="aw-form-label">Project Path</label>
                      <div className="aw-form-row">
                        <input
                          id="aw-ws-path"
                          className="aw-form-input"
                          value={newPath}
                          onChange={(e) => setNewPath(e.target.value)}
                          placeholder="Choose folder path (optional)"
                        />
                        <button type="button" className="aw-browse-btn" onClick={handleBrowse}>
                          Browse
                        </button>
                      </div>
                    </div>
                    {createError && <div className="aw-form-error">{createError}</div>}
                  </form>
                  <div className="aw-form-actions">
                    <button type="button" className="aw-form-cancel" onClick={handleCancelCreate}>
                      Cancel
                    </button>
                    <button type="submit" form="create-workspace-form" className="aw-form-submit" disabled={!newName.trim()}>
                      Create Workspace
                    </button>
                  </div>
                </div>
              </div>
            ) : !activeWorkspace ? (
              <div className="aw-empty glitch">
                {ambient}
                <div className="aw-empty-logo">
                  <Logo size={68} />
                </div>
                <h1 className="aw-empty-title">Alpha Workspace</h1>
                <p className="aw-empty-credit">Created By Depender</p>
                <AnimatedButton small onClick={() => setShowCreateForm(true)}>
                  Create Workspace
                </AnimatedButton>
              </div>
            ) : (
              <>
                {!hideTabBar && <TerminalTabs />}
                {!hasLayout ? (
                  <div className="aw-empty glitch">
                    {ambient}
                    <div className="aw-empty-icon">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 4H10C6.22876 4 4.34315 4 3.17157 5.17157C2 6.34315 2 8.22876 2 12C2 15.7712 2 17.6569 3.17157 18.8284C4.34315 20 6.22876 20 10 20H14C17.7712 20 19.6569 20 20.8284 18.8284C22 17.6569 22 15.7712 22 12C22 8.22876 22 6.34315 20.8284 5.17157C19.6569 4 17.7712 4 14 4Z" />
                        <path d="M7 9L8.83981 10.5858C9.61327 11.2525 10 11.5858 10 12C10 12.4142 9.61327 12.7475 8.83981 13.4142L7 15" />
                        <path d="M13 16H17" />
                      </svg>
                    </div>
                    <h1 className="aw-empty-title">{activeWorkspace.name}</h1>
                    <p className="aw-empty-sub">No active terminals.</p>
                    <AnimatedButton small onClick={() => addTerminal(activeWorkspaceId!)}>
                      New Terminal
                    </AnimatedButton>
                  </div>
                ) : (
                  <SplitView workspaceId={activeWorkspaceId!} />
                )}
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
      {initError && (
        <div className="loading-overlay">
          <div className="aw-init-error">
            <p>{initError}</p>
            <button onClick={() => { setInitError(null); loadWorkspaces() }}>Retry</button>
          </div>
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
        onClose={handleCloseSettings} 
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
