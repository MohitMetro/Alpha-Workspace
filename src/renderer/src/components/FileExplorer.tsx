import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { pathUtils } from '../utils/path'
import Archive03Icon from './Archive03Icon'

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
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
    )
  }
  const color = getExtColor(name, false)
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ color }}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  )
}

const ServerIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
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
  return pathUtils.basename(p)
}

function getAncestry(p: string): string[] {
  return pathUtils.getAncestry(p)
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
      className={`aw-file-row${isSelected ? ' selected' : ''}`}
      onClick={() => onActivate(file)}
      onContextMenu={(e) => onContextMenu(e, file)}
      title={file.path}
      draggable
      onDragStart={handleDragStart}
    >
      <span className="aw-file-row-icon">
        {getFileIcon(file.name, file.isDir === true)}
      </span>
      <span className="aw-file-row-name">{file.name}</span>
      {file.isDir && (
        <span className="aw-file-row-chevron">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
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
  const [pendingDelete, setPendingDelete] = useState<FileItem | null>(null)
  const [creating, setCreating] = useState<{ type: 'file' | 'dir' } | null>(null)
  const [creatingName, setCreatingName] = useState('')
  const creatingInputRef = useRef<HTMLInputElement>(null)

  const [width, setWidth] = useState(() => {
    try {
      return parseInt(localStorage.getItem('alpha-explorer-width') || '240', 10)
    } catch {
      return 240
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
    e.stopPropagation()
    const startX = e.clientX
    const startWidth = width
    setIsResizing(true)

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(180, Math.min(500, startWidth + (moveEvent.clientX - startX)))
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

  const rootAncestry = useMemo(() => getAncestry(directory), [directory])
  const currentPath = pathStack[pathStack.length - 1]
  // The explorer is scoped to the workspace: never navigate above the
  // workspace root (which also keeps every readdir inside the FS sandbox).
  const canGoBack = pathStack.length > rootAncestry.length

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
      console.error('[FileExplorer] read failed:', err)
      setError('Failed to read directory')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDir(currentPath)
  }, [currentPath, loadDir])

  const handleActivate = useCallback((file: FileItem) => {
    setPendingDelete(null)
    if (file.isDir === true) {
      setSearchQuery('')
      setPathStack((s) => [...s, file.path])
    } else {
      // openPath rejects when the file is outside the workspace roots (the
      // explorer can navigate above the root) — surface that instead of
      // leaving an unhandled rejection.
      window.electronAPI.fs.openPath(file.path).catch((err) => {
        console.error('[FileExplorer] open failed:', err)
        const msg = err instanceof Error ? err.message : String(err)
        setError(/Access denied|outside workspace/.test(msg)
          ? 'Cannot open — file is outside workspace roots'
          : 'Failed to open file')
      })
    }
  }, [])

  const handleBack = useCallback(() => {
    setPendingDelete(null)
    setSearchQuery('')
    setPathStack((s) => (s.length > rootAncestry.length ? s.slice(0, -1) : s))
  }, [rootAncestry.length])

  const handleCrumb = useCallback((index: number) => {
    setPendingDelete(null)
    setSearchQuery('')
    const base = rootAncestry.length - 1
    setPathStack((s) => s.slice(0, base + index + 1))
  }, [rootAncestry.length])

  const handleContextMenu = useCallback((e: React.MouseEvent, file: FileItem) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, file })
  }, [])

  // Deleting is recursive and permanent (no trash), so it requires an explicit
  // confirmation instead of firing on the first context-menu click.
  const handleDelete = useCallback((file: FileItem) => {
    setContextMenu(null)
    setPendingDelete(file)
  }, [])

  const confirmDelete = useCallback(async () => {
    const target = pendingDelete
    setPendingDelete(null)
    if (!target) return
    try {
      await window.electronAPI.fs.delete(target.path)
      loadDir(currentPath)
    } catch (err) {
      console.error('[FileExplorer] delete failed:', err)
      setError(`Failed to delete: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }, [pendingDelete, currentPath, loadDir])

  const handleCreateItem = useCallback(async () => {
    const name = creatingName.trim()
    if (!name || !creating) return
    try {
      const fullPath = pathUtils.join(currentPath, name)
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

  const filteredFiles = useMemo(
    () => files.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase())),
    [files, searchQuery]
  )

  const allCrumbs = pathStack.slice(rootAncestry.length - 1).map((p, i) => {
    const label = pathUtils.isRoot(p) ? p : basename(p)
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
      // Don't hijack keys while the user is working in a terminal pane or the
      // tab bar — only act when focus is on the page body or the explorer.
      const t = e.target as HTMLElement
      if (t.closest('.terminal-instance, .aw-pane-term, .aw-tabbar, .aw-pane-actions')) return
      if (contextMenu) { setContextMenu(null); return }
      if (pendingDelete) { setPendingDelete(null); return }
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
  }, [filteredFiles, selectedIndex, handleActivate, handleBack, canGoBack, contextMenu, creating, pendingDelete])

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
      className="aw-explorer"
      style={{ width, minWidth: width }}
      data-resizing={isResizing || undefined}
    >
      <div className={`aw-explorer-grip${isResizing ? ' active' : ''}`} onMouseDown={handleResizeMouseDown} title="Drag to resize explorer" />
      
      {/* Top Header */}
      <div className="aw-explorer-head">
        <div className="aw-explorer-title-row">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--accent-2)', flexShrink: 0 }}>
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v11z"></path>
          </svg>
          <span className="aw-explorer-title" title={workspaceName}>{workspaceName}</span>
        </div>
        <button className="aw-explorer-head-btn" onClick={() => setCreating({ type: 'file' })} title="New File">
          {/* strokeWidth tuned so the rendered stroke matches the sidebar toggle
              icon (2/24 at 14px = 1.17px): 1.08 × 13/12 ≈ 1.17px */}
          <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.08" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 1H3a1 1 0 00-1 1v8a1 1 0 001 1h6a1 1 0 001-1V4L7 1z"/>
            <path d="M7 1v3h3"/>
            <path d="M6 7v3M4.5 8.5h3"/>
          </svg>
        </button>
        <button className="aw-explorer-head-btn" onClick={() => setCreating({ type: 'dir' })} title="New Folder">
          {/* 1.87 × 15/24 ≈ 1.17px rendered */}
          <Archive03Icon size={15} strokeWidth={1.87} style={{ display: 'block' }} />
        </button>
        <button className="aw-explorer-head-btn" onClick={() => loadDir(currentPath)} title="Refresh">
          {/* 1.17 × 12/12 ≈ 1.17px rendered */}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.5 2v3h-3"/>
            <path d="M10.3 7.7a4.5 4.5 0 11-.8-5.2L10.5 5"/>
          </svg>
        </button>
        <button className="aw-explorer-head-btn close" onClick={onClose} title="Close Explorer">
          {/* 1.17 × 12/12 ≈ 1.17px rendered */}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round">
            <path d="M2 2l8 8M10 2l-8 8"/>
          </svg>
        </button>
      </div>

      {/* Path Breadcrumbs */}
      <div className="aw-explorer-breadcrumb" role="navigation" aria-label="Folder path">
        <button
          className="aw-explorer-back"
          onClick={handleBack}
          disabled={!canGoBack}
          title="Go back to previous folder"
          aria-label="Go back"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </button>
        <div className="aw-crumb-trail">
          {crumbs.map((c, i) => {
            const sep = i < crumbs.length - 1 && (
              <span className="aw-crumb-sep">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </span>
            )
            if ('ellipsis' in c) {
              return (
                <span key="ellipsis" className="aw-crumb-wrap">
                  <span className="aw-crumb ellipsis" title="Collapsed folders">…</span>
                  {sep}
                </span>
              )
            }
            return (
              <span key={c.path} className="aw-crumb-wrap">
                <button
                  className={`aw-crumb${i === crumbs.length - 1 ? ' active' : ''}${pathUtils.isRoot(c.path) ? ' root' : ''}`}
                  onClick={() => handleCrumb(c.index)}
                  title={c.path}
                >
                  {pathUtils.isRoot(c.path) ? <ServerIcon /> : c.label}
                </button>
                {sep}
              </span>
            )
          })}
        </div>
      </div>

      <div className="aw-explorer-search-wrap">
        <input
          type="text"
          className="aw-explorer-search"
          placeholder="Search files..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="aw-explorer-list">
        {loading ? (
          <div className="aw-explorer-spinner-wrap">
            <div className="aw-explorer-spinner" />
          </div>
        ) : error ? (
          <div className="aw-explorer-error">{error}</div>
        ) : (
          <>
            {creating && (
              <div className="aw-file-row">
                <span className="aw-file-row-icon">
                  {creating.type === 'dir' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-mid)' }}>
                      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  )}
                </span>
                <input
                  ref={creatingInputRef}
                  className="aw-file-create-input"
                  value={creatingName}
                  onChange={(e) => setCreatingName(e.target.value)}
                  onKeyDown={handleCreateKeyDown}
                  onBlur={handleCreateItem}
                  placeholder={creating.type === 'dir' ? 'Folder name...' : 'File name...'}
                />
              </div>
            )}
            {pathStack.length > rootAncestry.length && !creating && (
              <div
                className="aw-file-row up-dir"
                onClick={handleBack}
                title="Go up one level"
              >
                <span className="aw-file-row-icon">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--label-tertiary)' }}>
                    <path d="M12 19V5M5 12l7-7 7 7"></path>
                  </svg>
                </span>
                <span className="aw-file-row-name">..</span>
              </div>
            )}
            {filteredFiles.length === 0 && !creating ? (
              <div className="aw-explorer-empty">No files found</div>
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
        <div
          className="aw-ctx-menu"
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 132),
            top: Math.min(contextMenu.y, window.innerHeight - 84)
          }}
        >
          <button
            className="aw-ctx-item"
            onClick={() => {
              window.electronAPI.fs.openPath(contextMenu.file.path).catch((err) => {
                console.error('[FileExplorer] open failed:', err)
                const msg = err instanceof Error ? err.message : String(err)
                setError(/Access denied|outside workspace/.test(msg)
                  ? 'Cannot open — file is outside workspace roots'
                  : 'Failed to open file')
              })
              setContextMenu(null)
            }}
          >
            Open
          </button>
          <div className="aw-ctx-sep" />
          <button className="aw-ctx-item danger" onClick={() => handleDelete(contextMenu.file)}>
            Delete
          </button>
        </div>
      )}
      {pendingDelete && (
        <div className="explorer-confirm-delete">
          <span className="explorer-confirm-delete-text">
            Delete {pendingDelete.isDir ? 'folder' : 'file'} “{pendingDelete.name}”? This cannot be undone.
          </span>
          <div className="explorer-confirm-delete-actions">
            <button className="explorer-confirm-btn" onClick={() => setPendingDelete(null)}>Cancel</button>
            <button className="explorer-confirm-btn danger" onClick={confirmDelete}>Delete</button>
          </div>
        </div>
      )}
    </div>
  )
}
