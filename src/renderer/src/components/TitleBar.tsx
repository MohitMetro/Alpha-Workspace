import { useWorkspaceStore } from '../store/workspaceStore'

export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose = () => window.electronAPI.window.close()
  const { workspaces, activeWorkspaceId } = useWorkspaceStore()
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)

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
          </div>
        )}
      </div>
    </div>
  )
}
