import { useState, useRef, useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'

export default function TerminalTabs() {
  const {
    terminals, activeWorkspaceId, addTerminal, removeTerminal,
    setDraggedTerminal, renameTerminal, reorderTerminals,
    focusTerminal, focusedTerminalId, draggedTerminalId
  } = useWorkspaceStore(useShallow((s) => ({
    terminals: s.terminals,
    activeWorkspaceId: s.activeWorkspaceId,
    addTerminal: s.addTerminal,
    removeTerminal: s.removeTerminal,
    setDraggedTerminal: s.setDraggedTerminal,
    renameTerminal: s.renameTerminal,
    reorderTerminals: s.reorderTerminals,
    focusTerminal: s.focusTerminal,
    focusedTerminalId: s.focusedTerminalId,
    draggedTerminalId: s.draggedTerminalId
  })))

  const wsTerminals = terminals.filter((t) => t.workspaceId === activeWorkspaceId)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const editRef = useRef<HTMLInputElement>(null)

  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [dropPosition, setDropPosition] = useState<'left' | 'right'>('left')

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus()
      editRef.current.select()
    }
  }, [editingId])

  const handleAdd = () => { if (activeWorkspaceId) addTerminal(activeWorkspaceId) }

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
    if (e.key === 'Enter') finishEdit()
    else if (e.key === 'Escape') setEditingId(null)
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
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const pos = e.clientX < rect.left + rect.width / 2 ? 'left' : 'right'
    if (dropTargetId !== id || dropPosition !== pos) {
      setDropTargetId(id)
      setDropPosition(pos)
    }
  }

  const handleDragLeave = (e: React.DragEvent, id: string) => {
    if (dropTargetId === id) setDropTargetId(null)
  }

  const handleDrop = (e: React.DragEvent, id: string) => {
    e.preventDefault(); e.stopPropagation()
    if (!draggedTerminalId || draggedTerminalId === id) { setDropTargetId(null); return }
    const n = wsTerminals.length
    const d = wsTerminals.findIndex((t) => t.id === draggedTerminalId)
    const h = wsTerminals.findIndex((t) => t.id === id)
    if (d === -1 || h === -1) { setDropTargetId(null); return }
    const f = dropPosition === 'left'
      ? (d < h ? h - 1 : h)
      : (d < h ? h : h + 1)
    const reduced = wsTerminals.filter((t) => t.id !== draggedTerminalId)
    const targetId = f < reduced.length ? reduced[f].id : wsTerminals[n - 1].id
    reorderTerminals(draggedTerminalId, targetId)
    setDropTargetId(null)
  }

  return (
    <div className="aw-tabbar" role="tablist">
      {wsTerminals.map((t) => {
        const isFocused = focusedTerminalId === t.id
        const isDropTarget = dropTargetId === t.id

        return (
          <div
            key={t.id}
            role="tab"
            aria-selected={isFocused}
            tabIndex={isFocused ? 0 : -1}
            className={[
              'aw-tab',
              isFocused ? 'focused' : '',
              isDropTarget && dropPosition === 'left' ? 'drop-left' : '',
              isDropTarget && dropPosition === 'right' ? 'drop-right' : ''
            ].filter(Boolean).join(' ')}
            draggable
            onClick={() => focusTerminal(t.id)}
            onDragStart={(e) => handleDragStart(e, t.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e, t.id)}
            onDragLeave={(e) => handleDragLeave(e, t.id)}
            onDrop={(e) => handleDrop(e, t.id)}
            onDoubleClick={() => handleDoubleClick(t.id, t.name)}
          >
            <span className="aw-tab-dot" />

            {editingId === t.id ? (
              <input
                ref={editRef}
                className="aw-tab-rename"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={handleEditKeyDown}
                onBlur={finishEdit}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="aw-tab-label">{t.name}</span>
            )}

            <button
              className="aw-tab-close"
              aria-label="Close tab"
              onClick={(e) => { e.stopPropagation(); removeTerminal(t.id) }}
            >
              <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                <path d="M2 2l5 5M7 2l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
              </svg>
            </button>
          </div>
        )
      })}

      <button
        className="aw-tab-add"
        aria-label="New terminal"
        onClick={handleAdd}
        title="New terminal (Ctrl+`)"
      >
        <svg width="11" height="11" viewBox="0 0 11 11" fill="currentColor">
          <rect x="1" y="4.75" width="9" height="1.5" rx="0.75"/>
          <rect x="4.75" y="1" width="1.5" height="9" rx="0.75"/>
        </svg>
      </button>

      <span className="aw-tabbar-spacer" />
    </div>
  )
}
