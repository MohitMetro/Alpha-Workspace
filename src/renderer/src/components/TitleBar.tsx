import { useWorkspaceStore } from '../store/workspaceStore'

export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose   = () => window.electronAPI.window.close()

  const wsName = useWorkspaceStore((s) =>
    s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.name
  )

  return (
    <div className="aw-titlebar">
      <div className="aw-titlebar-spacer" />

      <div className="aw-titlebar-title">
        {wsName || 'Alpha Workspace'}
      </div>

      <div className="aw-titlebar-winctl">
        <button className="aw-winbtn" onClick={handleMinimize} aria-label="Minimize">
          <svg width="10" height="2" viewBox="0 0 10 2">
            <rect width="10" height="2" rx="0" fill="currentColor" />
          </svg>
        </button>
        <button className="aw-winbtn" onClick={handleMaximize} aria-label="Maximize">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <rect x="0.9" y="0.9" width="8.2" height="8.2" rx="0" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
        <button className="aw-winbtn close" onClick={handleClose} aria-label="Close">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
          </svg>
        </button>
      </div>
    </div>
  )
}
