import { useState, useEffect, useCallback, useRef } from 'react'

interface FileItem {
  name: string
  path: string
  isDir: boolean
}

interface FileExplorerProps {
  workspaceId: string
  workspaceName: string
  directory: string
  onClose: () => void
}

interface FileNodeProps {
  file: FileItem
  level: number
  onFileClick: (file: FileItem) => void
}

function FileNode({ file, level, onFileClick }: FileNodeProps) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', file.path)
    e.dataTransfer.effectAllowed = 'copy'
  }
  const [isOpen, setIsOpen] = useState(false)
  const [children, setChildren] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(false)

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!file.isDir) {
      onFileClick(file)
      return
    }

    const nextOpen = !isOpen
    setIsOpen(nextOpen)

    if (nextOpen && children.length === 0) {
      setLoading(true)
      try {
        const result = await window.electronAPI.fs.readdir(file.path)
        const sorted = [...result].sort((a, b) => {
          if (a.isDir && !b.isDir) return -1
          if (!a.isDir && b.isDir) return 1
          return a.name.localeCompare(b.name)
        })
        setChildren(sorted)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
  }

  return (
    <div>
      <div
        className={`explorer-item${file.isDir ? ' is-dir' : ' is-file'}`}
        onClick={handleToggle}
        title={file.path}
        draggable
        onDragStart={handleDragStart}
        style={{ paddingLeft: `${level * 12 + 8}px` }}
      >
        <span 
          className="file-icon" 
          style={{ 
            transform: file.isDir && isOpen ? 'rotate(90deg)' : 'none', 
            transition: 'transform 0.15s ease' 
          }}
        >
          {file.isDir ? (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
          )}
        </span>
        <span className="file-name">{file.name}</span>
      </div>

      {isOpen && file.isDir && (
        <div className="explorer-sub-list">
          {loading ? (
            <div className="explorer-loading-tiny" style={{ paddingLeft: `${(level + 1) * 12 + 18}px` }}>
              <span className="explorer-spinner-tiny" />
            </div>
          ) : children.length === 0 ? (
            <div className="explorer-empty-tiny" style={{ paddingLeft: `${(level + 1) * 12 + 18}px` }}>
              Empty Folder
            </div>
          ) : (
            children.map((child) => (
              <FileNode
                key={child.path}
                file={child}
                level={level + 1}
                onFileClick={onFileClick}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default function FileExplorer({ workspaceName, directory, onClose }: FileExplorerProps) {
  const [rootFiles, setRootFiles] = useState<FileItem[]>([])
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
      setWidth(newWidth)
      localStorage.setItem('alpha-explorer-width', String(newWidth))
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsResizing(false)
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

  const loadRootFiles = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await window.electronAPI.fs.readdir(directory)
      const sorted = [...result].sort((a, b) => {
        if (a.isDir && !b.isDir) return -1
        if (!a.isDir && b.isDir) return 1
        return a.name.localeCompare(b.name)
      })
      setRootFiles(sorted)
    } catch (err) {
      console.error(err)
      setError('Failed to read root directory')
    } finally {
      setLoading(false)
    }
  }, [directory])

  useEffect(() => {
    loadRootFiles()
  }, [loadRootFiles])

  const handleFileClick = async (file: FileItem) => {
    await window.electronAPI.fs.openPath(file.path)
  }

  const filteredFiles = rootFiles.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div 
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
            <button className="explorer-icon-btn" onClick={loadRootFiles} title="Refresh Files">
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
        <div className="explorer-search-wrapper">
          <input
            type="text"
            className="explorer-search"
            placeholder="Filter files..."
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
        ) : filteredFiles.length === 0 ? (
          <div className="explorer-empty">No files found</div>
        ) : (
          filteredFiles.map((file) => (
            <FileNode
              key={file.path}
              file={file}
              level={0}
              onFileClick={handleFileClick}
            />
          ))
        )}
      </div>
    </div>
  )
}
