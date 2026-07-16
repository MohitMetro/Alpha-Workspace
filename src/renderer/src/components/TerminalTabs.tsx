import { useState, useRef, useEffect, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'

export default function TerminalTabs() {
  const { terminals, activeWorkspaceId, addTerminal, removeTerminal, setDraggedTerminal, renameTerminal, reorderTerminals, focusTerminal, focusedTerminalId, draggedTerminalId, settings } =
    useWorkspaceStore(useShallow((s) => ({
      terminals: s.terminals,
      activeWorkspaceId: s.activeWorkspaceId,
      addTerminal: s.addTerminal,
      removeTerminal: s.removeTerminal,
      setDraggedTerminal: s.setDraggedTerminal,
      renameTerminal: s.renameTerminal,
      reorderTerminals: s.reorderTerminals,
      focusTerminal: s.focusTerminal,
      focusedTerminalId: s.focusedTerminalId,
      draggedTerminalId: s.draggedTerminalId,
      settings: s.settings
    })))

  const wsTerminals = terminals.filter((t) => t.workspaceId === activeWorkspaceId)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const editRef = useRef<HTMLInputElement>(null)

  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [dropPosition, setDropPosition] = useState<'left' | 'right'>('left')
  const [shellMenuOpen, setShellMenuOpen] = useState(false)
  const shellMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus()
      editRef.current.select()
    }
  }, [editingId])

  useEffect(() => {
    if (!shellMenuOpen) return
    const handler = (e: MouseEvent) => {
      if (shellMenuRef.current && !shellMenuRef.current.contains(e.target as Node)) {
        setShellMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [shellMenuOpen])

  const handleAdd = () => {
    if (activeWorkspaceId) addTerminal(activeWorkspaceId)
  }

  const handleDoubleClick = (id: string, name: string) => {
    setEditingId(id)
    setEditName(name)
  }

  const finishEdit = () => {
    const id = editingId
    const name = editName.trim()
    setEditingId(null)
    if (id && name) renameTerminal(id, name)
  }

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      finishEdit()
    } else if (e.key === 'Escape') {
      setEditingId(null)
    }
  }

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = 'move'
    setDraggedTerminal(id)
  }

  const handleDragEnd = () => {
    setDraggedTerminal(null)
    setDropTargetId(null)
    setDropPosition('left')
  }

  const handleDragOver = (e: React.DragEvent, id: string) => {
    if (!draggedTerminalId || draggedTerminalId === id) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDropTargetId(id)
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const midpoint = rect.left + rect.width / 2
    setDropPosition(e.clientX < midpoint ? 'left' : 'right')
  }

  const handleDragLeave = (e: React.DragEvent, id: string) => {
    if (dropTargetId === id && dropTargetId !== null) {
      setDropTargetId(null)
    }
  }

  const handleDrop = (e: React.DragEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    if (!draggedTerminalId || draggedTerminalId === id) {
      setDropTargetId(null)
      return
    }
    const n = wsTerminals.length
    const d = wsTerminals.findIndex((t) => t.id === draggedTerminalId)
    const h = wsTerminals.findIndex((t) => t.id === id)
    if (d === -1 || h === -1) {
      setDropTargetId(null)
      return
    }
    const f = dropPosition === 'left'
      ? (d < h ? h - 1 : h)
      : (d < h ? h : h + 1)
    const reduced = wsTerminals.filter((t) => t.id !== draggedTerminalId)
    const targetId = f < reduced.length ? reduced[f].id : wsTerminals[n - 1].id
    reorderTerminals(draggedTerminalId, targetId)
    setDropTargetId(null)
  }

  return (
    <div className="tab-bar" role="tablist">
      {wsTerminals.map((t) => {
        const isFocused = focusedTerminalId === t.id
        const isEditing = editingId === t.id
        const isDropTarget = dropTargetId === t.id
        const color = 'var(--accent)'
        return (
          <div
            key={t.id}
            className={`tab-item${isFocused ? ' active' : ''}${isDropTarget ? ' drop-target' : ''}`}
            role="tab"
            aria-selected={isFocused}
            tabIndex={isFocused ? 0 : -1}
            data-drop-position={isDropTarget ? dropPosition : undefined}
            draggable
            onClick={() => focusTerminal(t.id)}
            onDragStart={(e) => handleDragStart(e, t.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e, t.id)}
            onDragLeave={(e) => handleDragLeave(e, t.id)}
            onDrop={(e) => handleDrop(e, t.id)}
            onDoubleClick={() => handleDoubleClick(t.id, t.name)}
            style={{ '--tab-color': color } as React.CSSProperties}
          >
            <span className="tab-indicator" style={{ background: color, color }} />
            {isEditing ? (
              <input
                ref={editRef}
                className="tab-name-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={handleEditKeyDown}
                onBlur={finishEdit}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="tab-name">{t.name}</span>
            )}
            <button
              className="tab-close"
              aria-label="Close tab"
              onClick={(e) => { e.stopPropagation(); removeTerminal(t.id) }}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )
      })}
      <button className="tab-add-btn" aria-label="New terminal" onClick={handleAdd} title="New terminal (Ctrl+`)">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M5 1v8M1 5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {settings.profiles && settings.profiles.length > 0 && (
        <div ref={shellMenuRef} style={{ position: 'relative' }}>
          <button
            className="tab-add-btn"
            aria-label="New terminal with shell"
            onClick={() => setShellMenuOpen(!shellMenuOpen)}
            title="Choose shell profile"
            style={{ fontSize: 9, gap: 3 }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 4l2 2-2 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {shellMenuOpen && (
            <div className="explorer-context-menu" style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, minWidth: 140 }}>
              {settings.profiles.map((p, idx) => (
                <button
                  key={idx}
                  className="explorer-context-item"
                  onClick={() => {
                    if (activeWorkspaceId) addTerminal(activeWorkspaceId, p.command)
                    setShellMenuOpen(false)
                  }}
                >
                  {p.name || p.command}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <span className="tab-spacer" />
    </div>
  )
}
