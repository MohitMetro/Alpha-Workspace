import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'
import { Workspace } from '../types'
import Logo from './Logo'
import { pathUtils } from '../utils/path'

// Last two path segments, separator-agnostic (the old split('/') rendered
// whole Windows paths because they use backslashes).
function formatWsPath(dir: string): string {
  const anc = pathUtils.getAncestry(dir)
  if (anc.length === 0) return dir
  const leaf = pathUtils.basename(anc[anc.length - 1])
  const parent = anc.length >= 2 ? pathUtils.basename(anc[anc.length - 2]) : ''
  return parent ? `${parent} / ${leaf}` : leaf
}

interface SidebarProps {
  open: boolean
  onToggle: () => void
  onNewWorkspace: () => void
  onDeleteWorkspace: (id: string) => void
  onOpenSettings: () => void
  width: number
  onResize: (width: number) => void
  onResizeStart: () => void
  onResizeEnd: () => void
  explorerWorkspaceId: string | null
  onToggleExplorer: (id: string) => void
  onSelectWorkspace: (id: string) => void
}

const MIN_SIDEBAR_WIDTH = 160
const MAX_SIDEBAR_WIDTH = 500

const isMac = typeof window !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent)

// HugeIcons "sidebar-left-01" (stroke-rounded) — panel toggle glyph.
const SidebarToggleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12C2 8.25027 2 6.3754 2.95491 5.06107C3.26331 4.6366 3.6366 4.26331 4.06107 3.95491C5.3754 3 7.25027 3 11 3H13C16.7497 3 18.6246 3 19.9389 3.95491C20.3634 4.26331 20.7367 4.6366 21.0451 5.06107C22 6.3754 22 8.25027 22 12C22 15.7497 22 17.6246 21.0451 18.9389C20.7367 19.3634 20.3634 19.7367 19.9389 20.0451C18.6246 21 16.7497 21 13 21H11C7.25027 21 5.3754 21 4.06107 20.0451C3.6366 19.7367 3.26331 19.3634 2.95491 18.9389C2 17.6246 2 15.7497 2 12Z" />
    <path d="M9.5 3.5L9.5 20.5" />
  </svg>
)

// Gear logo; on button hover it spins continuously (see CSS).
const SettingsIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.74 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.74a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
)

const FolderOpenIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
)

const XIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
    <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
  </svg>
)

export default function WorkspaceSidebar({
  open, onToggle, onNewWorkspace, onDeleteWorkspace, onOpenSettings,
  width, onResize, onResizeStart, onResizeEnd,
  explorerWorkspaceId, onToggleExplorer, onSelectWorkspace
}: SidebarProps) {
  const { workspaces, activeWorkspaceId, renameWorkspace, reorderWorkspaces, terminals } =
    useWorkspaceStore(useShallow((s) => ({
      workspaces: s.workspaces,
      activeWorkspaceId: s.activeWorkspaceId,
      renameWorkspace: s.renameWorkspace,
      reorderWorkspaces: s.reorderWorkspaces,
      terminals: s.terminals
    })))

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [ctxMenu, setCtxMenu] = useState<{ wsId: string; x: number; y: number } | null>(null)
  const [groupInputWsId, setGroupInputWsId] = useState<string | null>(null)
  const [groupInputVal, setGroupInputVal] = useState('')
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null)
  const [dragOverPosition, setDragOverPosition] = useState<'above' | 'below' | null>(null)
  const [isDraggingGrip, setIsDraggingGrip] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const autoScrollDirRef = useRef<'up' | 'down' | null>(null)
  const autoScrollRafRef = useRef(0)
  const updateWorkspace = useWorkspaceStore((s) => s.updateWorkspace)

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })
  }

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startWidth = width
    setIsDraggingGrip(true)
    onResizeStart()

    const onMouseMove = (moveEvent: MouseEvent) => {
      const newWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, startWidth + moveEvent.clientX - startX))
      onResize(newWidth)
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setIsDraggingGrip(false)
      onResizeEnd()
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [width, onResize, onResizeStart, onResizeEnd])

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  const filteredWorkspaces = useMemo(() => {
    if (!searchQuery.trim()) return workspaces
    const q = searchQuery.toLowerCase()
    return workspaces.filter((ws) =>
      ws.name.toLowerCase().includes(q) ||
      ws.directory.toLowerCase().includes(q) ||
      (ws.group && ws.group.toLowerCase().includes(q))
    )
  }, [workspaces, searchQuery])

  const filteredGrouped = useMemo(() => {
    const groups = new Map<string, Workspace[]>()
    for (const ws of filteredWorkspaces) {
      const g = ws.group || ''
      const list = groups.get(g) || []
      list.push(ws)
      groups.set(g, list)
    }
    return groups
  }, [filteredWorkspaces])

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const editRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus()
      editRef.current.select()
    }
  }, [editingId])

  const handleDoubleClick = (ws: { id: string; name: string }) => {
    setEditingId(ws.id)
    setEditName(ws.name)
  }

  const stopAutoScroll = useCallback(() => {
    autoScrollDirRef.current = null
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current)
      autoScrollRafRef.current = 0
    }
  }, [])

  const startAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current) return
    const tick = () => {
      const dir = autoScrollDirRef.current
      const el = listRef.current
      if (!dir || !el) {
        autoScrollRafRef.current = 0
        return
      }
      el.scrollTop += dir === 'up' ? -6 : 6
      autoScrollRafRef.current = requestAnimationFrame(tick)
    }
    autoScrollRafRef.current = requestAnimationFrame(tick)
  }, [])

  const clearDragState = useCallback(() => {
    setDraggedItemId(null)
    setDragOverItemId(null)
    setDragOverPosition(null)
    stopAutoScroll()
  }, [stopAutoScroll])

  const handleDragStart = useCallback((e: React.DragEvent, wsId: string) => {
    e.dataTransfer.setData('text/plain', wsId)
    e.dataTransfer.effectAllowed = 'move'
    setDraggedItemId(wsId)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, wsId: string) => {
    // The source card must never act as its own drop target.
    if (!draggedItemId || draggedItemId === wsId) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const rect = e.currentTarget.getBoundingClientRect()
    const pos: 'above' | 'below' = e.clientY < rect.top + rect.height / 2 ? 'above' : 'below'
    // Only re-render when the target or its position actually changes, so
    // hovering doesn't re-render the whole list on every mousemove.
    if (dragOverItemId !== wsId || dragOverPosition !== pos) {
      setDragOverItemId(wsId)
      setDragOverPosition(pos)
    }
    // Auto-scroll the list while the pointer nears its top/bottom edge so cards
    // outside the viewport can be reached without lifting the mouse.
    const list = listRef.current
    if (list) {
      const r = list.getBoundingClientRect()
      const edge = 36
      const dir = e.clientY < r.top + edge ? 'up' : e.clientY > r.bottom - edge ? 'down' : null
      if (dir !== autoScrollDirRef.current) {
        autoScrollDirRef.current = dir
        if (dir) startAutoScroll()
        else stopAutoScroll()
      }
    }
  }, [draggedItemId, dragOverItemId, dragOverPosition, startAutoScroll, stopAutoScroll])

  const handleDragLeave = useCallback((e: React.DragEvent, wsId: string) => {
    // Ignore boundary crossings into the card's own children so the insertion
    // line doesn't flicker while the pointer moves across inner elements.
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    if (dragOverItemId === wsId) {
      setDragOverItemId(null)
      setDragOverPosition(null)
    }
  }, [dragOverItemId])

  const handleDrop = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    e.stopPropagation()
    const draggedId = e.dataTransfer.getData('text/plain')
    if (draggedId && draggedId !== targetId && dragOverPosition) {
      reorderWorkspaces(draggedId, targetId, dragOverPosition)
    }
    clearDragState()
  }, [dragOverPosition, reorderWorkspaces, clearDragState])

  const handleDragEnd = useCallback(() => {
    clearDragState()
  }, [clearDragState])

  // Kill the auto-scroll loop if the component unmounts mid-drag.
  useEffect(() => {
    return () => {
      if (autoScrollRafRef.current) cancelAnimationFrame(autoScrollRafRef.current)
    }
  }, [])

  // Dismiss the group-name modal on outside click (Enter/Escape already close).
  useEffect(() => {
    if (!groupInputWsId) return
    const handler = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!t.closest('.aw-ctx-menu')) setGroupInputWsId(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [groupInputWsId])

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') finishEdit()
    else if (e.key === 'Escape') setEditingId(null)
  }

  const finishEdit = async () => {
    const id = editingId
    const name = editName.trim()
    setEditingId(null)
    if (id && name) await renameWorkspace(id, name)
  }

  return (
    <div className={`aw-sidebar${!open ? ' closed' : ''}`}>
      {open && (
        <div
          className={`aw-sidebar-grip${isDraggingGrip ? ' active' : ''}`}
          onMouseDown={handleResizeMouseDown}
          title="Drag to resize sidebar"
        />
      )}

      {/* Header */}
      <div className="aw-sidebar-head">
        <div className="aw-sidebar-head-logo">
          <Logo size={24} />
          <span className="aw-sidebar-brand">Alpha Workspace</span>
        </div>
        <button
          className="aw-sidebar-collapse-btn"
          onClick={onToggle}
          title={`Toggle sidebar (${isMac ? '⌃\\' : 'Ctrl+\\'})`}
          aria-label="Collapse sidebar"
        >
          <SidebarToggleIcon />
        </button>
      </div>

      {/* Section label */}
      <div className="aw-sidebar-section">
        <div className="aw-sidebar-section-left">
          <span>Workspaces</span>
          {workspaces.length > 0 && (
            <span className="aw-ws-count">{workspaces.length}</span>
          )}
        </div>
        {!searchOpen && (
          <button className="aw-ws-search-btn" onClick={() => { setSearchOpen(true); setTimeout(() => searchRef.current?.focus(), 0) }} title="Search workspaces">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 17L21 21" />
              <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
            </svg>
          </button>
        )}
      </div>

      {searchOpen && (
        <div className="aw-ws-search">
          <input
            ref={searchRef}
            className="aw-ws-search-input"
            type="text"
            placeholder="Search workspaces..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setSearchOpen(false); setSearchQuery('') } }}
            onBlur={() => { if (!searchQuery) setSearchOpen(false) }}
          />
          {searchQuery && (
            <button className="aw-ws-search-clear" onClick={() => { setSearchQuery(''); searchRef.current?.focus() }}>
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Workspace list */}
      <div ref={listRef} className="aw-ws-list">
        {Array.from(filteredGrouped.entries()).map(([group, items]) => (
          <div key={group || '__ungrouped'}>
            {group && (
              <button className="aw-group-row" onClick={() => toggleGroup(group)}>
                <svg
                  width="8" height="8" viewBox="0 0 8 8" fill="none"
                  style={{
                    transform: collapsedGroups.has(group) ? 'rotate(-90deg)' : 'none',
                    transition: 'transform 0.15s'
                  }}
                >
                  <path d="M2 3l2 2 2-2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{group}</span>
              </button>
            )}

            {(!group || !collapsedGroups.has(group)) && items.map((ws) => {
              // Deterministic per-workspace identity: hash the name to a hue so
              // every workspace gets its own gradient avatar that stays stable.
              let hue = 260
              for (let i = 0; i < ws.name.length; i++) hue = (hue * 31 + ws.name.charCodeAt(i)) % 360
              return (
              <div
                key={ws.id}
                className={[
                  'aw-ws-card',
                  ws.id === activeWorkspaceId ? 'active' : '',
                  ws.id === draggedItemId ? 'dragging' : '',
                  dragOverItemId === ws.id ? `drag-over-${dragOverPosition}` : ''
                ].filter(Boolean).join(' ')}
                // e.detail === 0 is the classic signature of the click the
                // browser dispatches right after a drag-drop; ignore it so a
                // reorder never also switches the active workspace.
                onClick={(e) => { if (e.detail === 0) return; onSelectWorkspace(ws.id) }}
                onDoubleClick={() => handleDoubleClick(ws)}
                onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ wsId: ws.id, x: e.clientX, y: e.clientY }) }}
                draggable
                onDragStart={(e) => handleDragStart(e, ws.id)}
                onDragOver={(e) => handleDragOver(e, ws.id)}
                onDragLeave={(e) => handleDragLeave(e, ws.id)}
                onDrop={(e) => handleDrop(e, ws.id)}
                onDragEnd={handleDragEnd}
              >
                {/* Avatar — gradient identity from --ws-hue (see styles.css) */}
                <div className="aw-ws-avatar" style={{ ['--ws-hue' as string]: hue }}>
                  {ws.name.charAt(0).toUpperCase()}
                </div>

                {/* Name / edit */}
                <div className="aw-ws-info">
                  {editingId === ws.id ? (
                    <input
                      ref={editRef}
                      className="aw-ws-edit-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={handleEditKeyDown}
                      onBlur={finishEdit}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <>
                      <div className="aw-ws-name">{ws.name}</div>
                      {ws.directory && (
                        <div className="aw-ws-path">
                          {formatWsPath(ws.directory)}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Actions */}
                <span className="aw-ws-term-count">{terminals.filter((t) => t.workspaceId === ws.id).length}</span>
                <div className="aw-ws-actions">
                  {ws.hasProjectPath && (
                    <button
                      className={`aw-ws-action-btn explorer${explorerWorkspaceId === ws.id ? ' on' : ''}`}
                      onClick={(e) => { e.stopPropagation(); onToggleExplorer(ws.id) }}
                      title="Toggle File Explorer"
                      aria-label="Toggle File Explorer"
                    >
                      <FolderOpenIcon />
                    </button>
                  )}
                  <button
                    className="aw-ws-action-btn danger"
                    aria-label="Delete workspace"
                    onClick={(e) => { e.stopPropagation(); onDeleteWorkspace(ws.id) }}
                    title="Delete workspace"
                  >
                    <XIcon />
                  </button>
                </div>
              </div>
            )
            })}
          </div>
        ))}

        {workspaces.length === 0 && (
          <div className="aw-ws-empty">
            No workspaces yet<br />
            Click <strong>New Workspace</strong> below
          </div>
        )}
        {workspaces.length > 0 && filteredWorkspaces.length === 0 && (
          <div className="aw-ws-empty">
            No workspaces match<br />
            <strong>"{searchQuery}"</strong>
          </div>
        )}
      </div>

      {/* Context menu */}
      {ctxMenu && (
        <div
          className="aw-ctx-menu"
          style={{
            left: Math.min(ctxMenu.x, window.innerWidth - 168),
            top: Math.min(ctxMenu.y, window.innerHeight - 96)
          }}
          onMouseLeave={() => setCtxMenu(null)}
        >
          <button
            className="aw-ctx-item"
            onClick={() => {
              const ws = workspaces.find((w) => w.id === ctxMenu.wsId)
              setGroupInputWsId(ctxMenu.wsId)
              setGroupInputVal(ws?.group || '')
              setCtxMenu(null)
            }}
          >
            Set Group…
          </button>
          <button
            className="aw-ctx-item"
            onClick={() => {
              updateWorkspace(ctxMenu.wsId, { group: undefined })
              setCtxMenu(null)
            }}
          >
            Remove from Group
          </button>
        </div>
      )}

      {/* Group input modal */}
      {groupInputWsId && (
        <div className="aw-ctx-menu" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
          <div style={{ padding: '6px 12px', color: 'var(--label-secondary)', fontSize: '12px' }}>Group name:</div>
          <input
            className="file-create-input"
            style={{ margin: '0 8px 8px', width: 'calc(100% - 16px)' }}
            value={groupInputVal}
            autoFocus
            onChange={(e) => setGroupInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                updateWorkspace(groupInputWsId, { group: groupInputVal.trim() || undefined })
                setGroupInputWsId(null)
              } else if (e.key === 'Escape') {
                setGroupInputWsId(null)
              }
            }}
          />
        </div>
      )}

      {/* Footer */}
      <div className="aw-sidebar-footer">
        <button
          className="cssbuttons-io-button"
          onClick={onNewWorkspace}
          title={`New workspace (${isMac ? '⌘N' : 'Ctrl+N'})`}
        >
          <span className="cssbuttons-io-label">New Workspace</span>
          <div className="icon">
            <svg height="24" width="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M0 0h24v24H0z" fill="none"></path>
              <path d="M16.172 11l-5.364-5.364 1.414-1.414L20 12l-7.778 7.778-1.414-1.414L16.172 13H4v-2z" fill="currentColor"></path>
            </svg>
          </div>
        </button>
        <button
          className="aw-settings-btn"
          onClick={onOpenSettings}
          title={`Settings (${isMac ? '⌘,' : 'Ctrl+,'})`}
          aria-label="Settings"
        >
          <SettingsIcon />
        </button>
      </div>
    </div>
  )
}
