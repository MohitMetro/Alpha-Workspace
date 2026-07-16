import { useState, useEffect, useCallback, useRef } from 'react'

interface FileItem {
  name: string
  path: string
  isDir: boolean
}

const ICON_COLORS: Record<string, string> = {
  js: '#f7df1e',
  jsx: '#61dafb',
  ts: '#3178c6',
  tsx: '#3178c6',
  py: '#3776ab',
  rb: '#cc342d',
  go: '#00add8',
  rs: '#dea584',
  java: '#ed8b00',
  c: '#555555',
  cpp: '#f34b7d',
  h: '#555555',
  cs: '#239120',
  php: '#777bb4',
  swift: '#f05138',
  kt: '#7f52ff',
  html: '#e34c26',
  css: '#563d7c',
  scss: '#c6538c',
  less: '#1d365d',
  json: '#292929',
  yaml: '#cb171e',
  yml: '#cb171e',
  toml: '#9c4221',
  xml: '#0060ac',
  md: '#083fa1',
  txt: '#6e7681',
  sh: '#89e051',
  bash: '#89e051',
  zsh: '#89e051',
  fish: '#89e051',
  svg: '#ffb13b',
  png: '#a371f7',
  jpg: '#a371f7',
  jpeg: '#a371f7',
  gif: '#a371f7',
  ico: '#a371f7',
  webp: '#a371f7',
  pdf: '#ff0000',
  zip: '#da5b0b',
  tar: '#da5b0b',
  gz: '#da5b0b',
  env: '#ecd53f',
  gitignore: '#f05033',
  dockerfile: '#2496ed',
  lock: '#888',
}

function getExtColor(name: string, isDir: boolean): string {
  if (isDir) return 'var(--accent-mid)'
  const lower = name.toLowerCase()
  if (lower === 'dockerfile') return '#2496ed'
  if (lower === '.gitignore') return '#f05033'
  if (lower.startsWith('.env')) return '#ecd53f'
  const ext = lower.split('.').pop() || ''
  return ICON_COLORS[ext] || 'var(--label-tertiary)'
}

function getFileIcon(name: string, isDir: boolean): React.ReactNode {
  if (isDir) {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
    )
  }
  const color = getExtColor(name, false)
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color }}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  )
}

const ServerIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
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
  onContextMenu,
  isSelected,
}: {
  file: FileItem
  onActivate: (file: FileItem) => void
  onContextMenu: (e: React.MouseEvent, file: FileItem) => void
  isSelected: boolean
}) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', file.path)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div
      className={`explorer-item${file.isDir === true ? ' is-dir' : ' is-file'}${isSelected ? ' selected' : ''}`}
      onClick={() => onActivate(file)}
      onContextMenu={(e) => onContextMenu(e, file)}
      title={file.path}
      draggable
      onDragStart={handleDragStart}
    >
      <span className="file-icon">
        {getFileIcon(file.name, file.isDir === true)}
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
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; file: FileItem } | null>(null)
  const [creating, setCreating] = useState<{ type: 'file' | 'dir' } | null>(null)
  const [creatingName, setCreatingName] = useState('')
  const creatingInputRef = useRef<HTMLInputElement>(null)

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

  useEffect(() => {
    if (creating && creatingInputRef.current) {
      creatingInputRef.current.focus()
      creatingInputRef.current.select()
    }
  }, [creating])

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    setIsResizing(true)

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(160, Math.min(450, startWidth + moveEvent.clientX - startX))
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

  const handleContextMenu = useCallback((e: React.MouseEvent, file: FileItem) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, file })
  }, [])

  const handleDelete = useCallback(async (file: FileItem) => {
    setContextMenu(null)
    try {
      await window.electronAPI.fs.delete(file.path)
      loadDir(currentPath)
    } catch (err) {
      console.error('[FileExplorer] delete failed:', err)
      setError(`Failed to delete: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }, [currentPath, loadDir])

  const handleCreateItem = useCallback(async () => {
    const name = creatingName.trim()
    if (!name || !creating) return
    try {
      const fullPath = `${currentPath}/${name}`
      if (creating.type === 'dir') {
        await window.electronAPI.fs.mkdir(fullPath)
      } else {
        await window.electronAPI.fs.writefile(fullPath, '')
      }
      setCreating(null)
      setCreatingName('')
      loadDir(currentPath)
    } catch (err) {
      console.error('[FileExplorer] create failed:', err)
      setError(`Failed to create: ${err instanceof Error ? err.message : 'Unknown error'}`)
      setCreating(null)
      setCreatingName('')
    }
  }, [creating, creatingName, currentPath, loadDir])

  const handleCreateKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreateItem()
    if (e.key === 'Escape') { setCreating(null); setCreatingName('') }
  }, [handleCreateItem])

  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const allCrumbs = pathStack.map((p, i) => {
    const label = p === '/' ? '/' : basename(p)
    return { path: p, label, index: i }
  })

  const MAX_CRUMBS = 4
  type Crumb = (typeof allCrumbs)[number]
  const crumbs: (Crumb | { ellipsis: true })[] =
    allCrumbs.length > MAX_CRUMBS
      ? [allCrumbs[0], { ellipsis: true }, ...allCrumbs.slice(-2)]
      : allCrumbs

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (contextMenu) { setContextMenu(null); return }
      if (creating) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((i) => Math.min(filteredFiles.length - 1, i + 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((i) => Math.max(0, i - 1))
      }
      if (e.key === 'Enter' && selectedIndex >= 0 && selectedIndex < filteredFiles.length) {
        e.preventDefault()
        handleActivate(filteredFiles[selectedIndex])
      }
      if (e.key === 'Backspace' && canGoBack) {
        e.preventDefault()
        handleBack()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [filteredFiles, selectedIndex, handleActivate, handleBack, canGoBack, contextMenu, creating])

  useEffect(() => {
    setSelectedIndex(-1)
  }, [currentPath, searchQuery])

  useEffect(() => {
    if (!contextMenu) return
    const handler = () => setContextMenu(null)
    document.addEventListener('click', handler)
    document.addEventListener('contextmenu', handler)
    return () => {
      document.removeEventListener('click', handler)
      document.removeEventListener('contextmenu', handler)
    }
  }, [contextMenu])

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
            <button className="explorer-icon-btn" onClick={() => setCreating({ type: 'file' })} title="New File">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </button>
            <button className="explorer-icon-btn" onClick={() => setCreating({ type: 'dir' })} title="New Folder">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <line x1="12" y1="11" x2="12" y2="17" />
                <line x1="9" y1="14" x2="15" y2="14" />
              </svg>
            </button>
            <button className="explorer-icon-btn" onClick={() => loadDir(currentPath)} title="Refresh">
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
            {crumbs.map((c, i) => {
              const sep = i < crumbs.length - 1 && (
                <span className="explorer-crumb-sep">
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </span>
              )
              if ('ellipsis' in c) {
                return (
                  <span key="ellipsis" className="explorer-crumb-wrap">
                    <span className="explorer-crumb ellipsis" title="Collapsed folders">…</span>
                    {sep}
                  </span>
                )
              }
              return (
                <span key={c.path} className="explorer-crumb-wrap">
                  <button
                    className={`explorer-crumb${i === crumbs.length - 1 ? ' current' : ''}${c.path === '/' ? ' root-crumb' : ''}`}
                    onClick={() => handleCrumb(c.index)}
                    title={c.path}
                  >
                    {c.path === '/' ? <ServerIcon /> : c.label}
                  </button>
                  {sep}
                </span>
              )
            })}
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
            {creating && (
              <div className="explorer-item creating">
                <span className="file-icon">
                  {creating.type === 'dir' ? (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
                      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    </svg>
                  ) : (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  )}
                </span>
                <input
                  ref={creatingInputRef}
                  className="file-create-input"
                  value={creatingName}
                  onChange={(e) => setCreatingName(e.target.value)}
                  onKeyDown={handleCreateKeyDown}
                  onBlur={handleCreateItem}
                  placeholder={creating.type === 'dir' ? 'Folder name...' : 'File name...'}
                />
              </div>
            )}
            {currentPath !== '/' && !creating && (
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
            {filteredFiles.length === 0 && !creating ? (
              <div className="explorer-empty">No files found</div>
            ) : (
              filteredFiles.map((file, i) => (
                <ExplorerRow
                  key={file.path}
                  file={file}
                  onActivate={handleActivate}
                  onContextMenu={handleContextMenu}
                  isSelected={i === selectedIndex}
                />
              ))
            )}
          </>
        )}
      </div>

      {contextMenu && (
        <div className="explorer-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
          <button className="explorer-context-item" onClick={() => { window.electronAPI.fs.openPath(contextMenu.file.path); setContextMenu(null) }}>
            Open
          </button>
          <div className="explorer-context-separator" />
          <button className="explorer-context-item danger" onClick={() => handleDelete(contextMenu.file)}>
            Delete
          </button>
        </div>
      )}
    </div>
  )
}
