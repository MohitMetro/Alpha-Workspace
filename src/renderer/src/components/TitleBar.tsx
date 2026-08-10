import { useWorkspaceStore } from '../store/workspaceStore'

export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose   = () => window.electronAPI.window.close()

  const wsName = useWorkspaceStore((s) =>
    s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.name
  )

  return (
    <div className="aw-titlebar" role="region" aria-label="Title bar">
      <div className="aw-titlebar-spacer" />

      <div className="aw-titlebar-title">
        {wsName || 'Alpha Workspace'}
      </div>

      <div className="aw-titlebar-winctl">
        <button type="button" className="aw-winbtn" onClick={handleMinimize} aria-label="Minimize">
          <svg width="10" height="2" viewBox="0 0 10 2">
            <rect width="10" height="2" fill="currentColor" />
          </svg>
        </button>
        <button type="button" className="aw-winbtn" onClick={handleMaximize} aria-label="Maximize">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <rect x="1.2" y="1.2" width="7.6" height="7.6" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
        <button type="button" className="aw-winbtn close" onClick={handleClose} aria-label="Close">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  )
}
