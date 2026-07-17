export default function TitleBar() {
  const handleMinimize = () => window.electronAPI.window.minimize()
  const handleMaximize = () => window.electronAPI.window.maximize()
  const handleClose = () => window.electronAPI.window.close()

  return (
    <div className="titlebar">
      <div className="titlebar-drag">
        <div className="titlebar-controls">
          <button className="win-btn win-minimize" onClick={handleMinimize} aria-label="Minimize">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
          </button>
          <button className="win-btn win-maximize" onClick={handleMaximize} aria-label="Maximize">
            <svg width="10" height="10" viewBox="0 0 10 10"><rect x="2.4" y="2.4" width="5.2" height="5.2" rx="1" stroke="currentColor" strokeWidth="1.1" fill="none" /></svg>
          </button>
          <button className="win-btn win-close" onClick={handleClose} aria-label="Close">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
    </div>
  )
}
