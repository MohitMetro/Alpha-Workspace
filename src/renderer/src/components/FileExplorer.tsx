import { useState, useEffect, useCallback, useRef } from 'react'

interface FileItem {
  name: string
  path: string
  isDir: boolean
}

const ServerIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', marginTop: '-2.5px' }}>
    <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
    <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
    <line x1="6" y1="6" x2="6.01" y2="6" strokeWidth="3" />
    <line x1="6" y1="18" x2="6.01" y2="18" strokeWidth="3" strokeLinecap="round" />
  </svg>
)


interface FileExplorerProps {
  workspaceId: string
  workspaceName: string
  directory: string
  onClose: () => void
}

function basename(p: string): string {
  const clean = p.replace(/\/+$/, '')
  const idx = clean.lastIndexOf('/')
  return idx === -1 ? clean : clean.slice(idx + 1)
}

function getAncestry(p: string): string[] {
  const clean = p.replace(/\/+$/, '')
  if (clean === '' || clean === '/') return ['/']
  const parts = clean.split('/').filter(Boolean)
  const acc: string[] = ['/']
  let cur = ''
  for (const part of parts) {
    cur += '/' + part
    acc.push(cur)
  }
  return acc
}

function ExplorerRow({
  file,
  onActivate,
}: {
  file: FileItem
  onActivate: (file: FileItem) => void
}) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', file.path)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div
      className={`explorer-item${file.isDir === true ? ' is-dir' : ' is-file'}`}
      onClick={() => onActivate(file)}
      title={file.path}
      draggable
      onDragStart={handleDragStart}
    >
      <span className="file-icon">
        {file.isDir ? (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
          </svg>
        ) : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
        )}
      </span>
      <span className="file-name">{file.name}</span>
      {file.isDir && (
        <span className="explorer-row-chevron">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </span>
      )}
    </div>
  )
}

export default function FileExplorer({ workspaceName, directory, onClose }: FileExplorerProps) {
  const [pathStack, setPathStack] = useState<string[]>(() => getAncestry(directory))
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  const [width, setWidth] = useState(() => {
    try {
      return parseInt(localStorage.getItem('alpha-explorer-width') || '220', 10)
    } catch {
      return 220
    }
  })
  const [isResizing, setIsResizing] = useState(false)

  const resizeCleanupRef = useRef<(() => void) | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const pendingWidthRef = useRef(width)

  useEffect(() => {
    return () => {
      if (resizeCleanupRef.current) resizeCleanupRef.current()
    }
  }, [])

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    setIsResizing(true)

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(160, Math.min(450, startWidth + moveEvent.clientX - startX))
      // Write straight to the DOM during the drag; committing to React state +
      // localStorage on every mousemove is what made resizing feel laggy.
      pendingWidthRef.current = newWidth
      const el = rootRef.current
      if (el) {
        el.style.width = `${newWidth}px`
        el.style.minWidth = `${newWidth}px`
      }
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizing(false)
      const finalWidth = pendingWidthRef.current
      setWidth(finalWidth)
      try { localStorage.setItem('alpha-explorer-width', String(finalWidth)) } catch {}
      resizeCleanupRef.current = null
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    resizeCleanupRef.current = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [width])

  const currentPath = pathStack[pathStack.length - 1]
  const canGoBack = currentPath !== '/'

  useEffect(() => {
    setPathStack(getAncestry(directory))
    setSearchQuery('')
  }, [directory])

  const loadDir = useCallback(async (path: string) => {
    setLoading(true)
    setError(null)
    try {
      const result = await window.electronAPI.fs.readdir(path)
      const sorted = [...result].sort((a, b) => {
        if (a.isDir && !b.isDir) return -1
        if (!a.isDir && b.isDir) return 1
        return a.name.localeCompare(b.name)
      })
      setFiles(sorted)
    } catch (err) {
      console.error(err)
      setError('Failed to read directory')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDir(currentPath)
  }, [currentPath, loadDir])

  const handleActivate = useCallback((file: FileItem) => {
    if (file.isDir === true) {
      setSearchQuery('')
      setPathStack((s) => [...s, file.path])
    } else {
      window.electronAPI.fs.openPath(file.path)
    }
  }, [])

  const handleBack = useCallback(() => {
    setSearchQuery('')
    setPathStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
  }, [])

  const handleCrumb = useCallback((index: number) => {
    setSearchQuery('')
    setPathStack((s) => s.slice(0, index + 1))
  }, [])

  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const crumbs = pathStack.map((p, i) => {
    let label: string
    if (p === '/') label = '/'
    else if (p === directory) label = workspaceName
    else label = basename(p)
    return { path: p, label, index: i }
  })

  return (
    <div
      ref={rootRef}
      className="file-explorer"
      style={{ width, minWidth: width }}
      data-resizing={isResizing || undefined}
    >
      <div className="explorer-resize-handle" onMouseDown={handleResizeMouseDown} />
      <div className="explorer-header">
        <div className="explorer-title-row">
          <div className="explorer-title-container">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-2)' }}>
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
            <span className="explorer-title" title={workspaceName}>{workspaceName} Files</span>
          </div>
          <div className="explorer-actions">
            <button className="explorer-icon-btn" onClick={() => loadDir(currentPath)} title="Refresh Files">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"></path>
              </svg>
            </button>
            <button className="explorer-icon-btn close-btn" onClick={onClose} title="Close Explorer">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <div className="explorer-breadcrumb" role="navigation" aria-label="Folder path">
          <button
            className="explorer-back-btn"
            onClick={handleBack}
            disabled={!canGoBack}
            title="Go back to previous folder"
            aria-label="Go back"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <div className="explorer-crumbs">
            {crumbs.map((c, i) => (
              <span key={c.path} className="explorer-crumb-wrap">
                <button
                  className={`explorer-crumb${i === crumbs.length - 1 ? ' current' : ''}`}
                  onClick={() => handleCrumb(c.index)}
                  title={c.path}
                >
                  {c.path === '/' ? <ServerIcon /> : c.label}
                </button>
                {i < crumbs.length - 1 && (
                  <span className="explorer-crumb-sep">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>

        <div className="explorer-search-wrapper">
          <input
            type="text"
            className="explorer-search"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="explorer-file-list">
        {loading ? (
          <div className="explorer-loading">
            <div className="explorer-spinner" />
          </div>
        ) : error ? (
          <div className="explorer-error">{error}</div>
        ) : (
          <>
            {currentPath !== '/' && (
              <div
                className="explorer-item explorer-up"
                onClick={handleBack}
                title="Go up one level"
              >
                <span className="file-icon">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
                    <path d="M12 19V5M5 12l7-7 7 7"></path>
                  </svg>
                </span>
                <span className="file-name">..</span>
              </div>
            )}
            {filteredFiles.length === 0 ? (
              <div className="explorer-empty">No files found</div>
            ) : (
              filteredFiles.map((file) => (
                <ExplorerRow key={file.path} file={file} onActivate={handleActivate} />
              ))
            )}
          </>
        )}
      </div>
    </div>
  )
}
