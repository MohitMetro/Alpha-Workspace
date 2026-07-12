export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose = () => window.electronAPI.window.close()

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
      </div>
    </div>
  )
}
