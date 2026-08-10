import React, { useRef, useState, useCallback, useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { LayoutNode, SplitNode, DropZone } from '../types'
import { useWorkspaceStore } from '../store/workspaceStore'
import { findPaneByTerminal } from '../store/layoutUtils'
import TerminalPane from './TerminalPane'
import AnimatedButton from './AnimatedButton'

function getDropZone(cx: number, cy: number, w: number, h: number): DropZone {
  if (w < 120 || h < 120) return 'center'
  const mx = cx / w
  const my = cy / h
  if (my < 0.25) return 'top'
  if (my > 0.75) return 'bottom'
  if (mx < 0.25) return 'left'
  if (mx > 0.75) return 'right'
  return 'center'
}

function PaneDropTarget({
  paneId,
  terminalId,
  children
}: {
  paneId: string
  terminalId: string
  children: React.ReactNode
}) {
  const draggedTerminalId = useWorkspaceStore((s) => s.draggedTerminalId)
  const splitPane = useWorkspaceStore((s) => s.splitPane)
  const ref = useRef<HTMLDivElement>(null)
  const [zone, setZone] = useState<DropZone | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const cx = e.clientX - rect.left
    const cy = e.clientY - rect.top
    const z = getDropZone(cx, cy, rect.width, rect.height)
    if (z !== zone) setZone(z)
    e.preventDefault()
  }, [zone])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (!ref.current?.contains(e.relatedTarget as Node)) setZone(null)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const z = zone
    setZone(null)
    if (!z || z === 'center') return
    const s = useWorkspaceStore.getState()
    if (s.draggedTerminalId) {
      splitPane(paneId, z)
    }
  }, [zone, paneId, splitPane])

  const showOverlay = draggedTerminalId && zone && zone !== 'center'

  return (
    <div
      ref={ref}
      className="aw-pane-drop"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {children}
      {draggedTerminalId && (
        <div
          className="aw-pane-drop-catcher"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        />
      )}
      {showOverlay && <div className={`aw-drop-overlay aw-drop-${zone}`} />}
    </div>
  )
}

function SplitGutter({ splitNode }: { splitNode: SplitNode }) {
  const setSplitWeight = useWorkspaceStore((s) => s.setSplitWeight)
  const gutterRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const draggingRef = useRef(false)
  const pendingRatioRef = useRef(splitNode.weights[0])
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      if (cleanupRef.current) cleanupRef.current()
    }
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const gutter = gutterRef.current
    if (!gutter) return
    const parent = gutter.parentElement
    if (!parent) return

    const prevPane = gutter.previousElementSibling as HTMLElement | null
    const nextPane = gutter.nextElementSibling as HTMLElement | null

    const parentRect = parent.getBoundingClientRect()
    const isHorizontal = splitNode.dir === 'h'
    const totalSize = isHorizontal ? parentRect.width : parentRect.height

    setDragging(true)
    draggingRef.current = true
    let moved = false

    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return
      const pos = isHorizontal ? e.clientX - parentRect.left : e.clientY - parentRect.top
      const ratio = Math.max(0.1, Math.min(0.9, pos / totalSize))
      moved = true
      pendingRatioRef.current = ratio
      if (prevPane) prevPane.style.flex = String(ratio)
      if (nextPane) nextPane.style.flex = String(1 - ratio)
    }

    const onMouseUp = () => {
      draggingRef.current = false
      setDragging(false)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      if (moved) setSplitWeight(splitNode.id, pendingRatioRef.current)
      cleanupRef.current = null
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'

    cleanupRef.current = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [splitNode.id, splitNode.dir, setSplitWeight])

  return (
    <div
      ref={gutterRef}
      className={`aw-gutter${dragging ? ' active' : ''}`}
      onMouseDown={handleMouseDown}
    />
  )
}

function isSplitLayout(node: LayoutNode | undefined): boolean {
  return node?.type === 'split'
}

const EXPAND_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M2 5V2h3M10 7v3H7M2 7v3h3M10 5V2H7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" />
  </svg>
)

const RESTORE_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <rect x="1.5" y="1.5" width="4" height="4" rx="0" stroke="currentColor" strokeWidth="1.8" />
    <rect x="6.5" y="1.5" width="4" height="4" rx="0" stroke="currentColor" strokeWidth="1.8" />
    <rect x="1.5" y="6.5" width="4" height="4" rx="0" stroke="currentColor" strokeWidth="1.8" />
    <rect x="6.5" y="6.5" width="4" height="4" rx="0" stroke="currentColor" strokeWidth="1.8" />
  </svg>
)

const CLOSE_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
  </svg>
)

const PLUS_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

function PaneToolbar({
  onClose,
  onExpand,
  expandIcon,
  expandTitle,
  terminalId,
  termName,
}: {
  termName?: string
  onClose: () => void
  onExpand: () => void
  expandIcon: React.ReactNode
  expandTitle: string
  terminalId?: string
}) {
  const setDraggedTerminal = useWorkspaceStore((s) => s.setDraggedTerminal)
  const addTerminal = useWorkspaceStore((s) => s.addTerminal)
  const terminals = useWorkspaceStore((s) => s.terminals)
  const hideTabBar = useWorkspaceStore((s) => s.settings.hideTabBar)
  const term = terminalId ? terminals.find((t) => t.id === terminalId) : null
  const workspaceId = term?.workspaceId ?? ''

  const handleDragStart = (e: React.DragEvent) => {
    if (!terminalId) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', terminalId)
    setTimeout(() => setDraggedTerminal(terminalId), 0)
  }

  const handleDragEnd = () => {
    setDraggedTerminal(null)
  }

  return (
    <div
      className="aw-pane-actions"
      draggable={!!terminalId}
      onDragStart={terminalId ? handleDragStart : undefined}
      onDragEnd={terminalId ? handleDragEnd : undefined}
    >
      {hideTabBar && (
        <button className="aw-pane-btn add" onClick={() => addTerminal(workspaceId)} title="New terminal (Ctrl+`)">
          {PLUS_ICON}
        </button>
      )}
      <button className="aw-pane-btn expand" onClick={onExpand} title={expandTitle}>
        {expandIcon}
      </button>
      <button className="aw-pane-btn close" onClick={onClose} title="Close terminal pane">
        {CLOSE_ICON}
      </button>
    </div>
  )
}

function PaneStatusBar({ terminalId }: { terminalId: string }) {
  const terminals = useWorkspaceStore((s) => s.terminals)
  const allWorkspaces = useWorkspaceStore((s) => s.workspaces)
  const term = terminals.find((t) => t.id === terminalId)
  const ws = allWorkspaces.find((w) => w.id === term?.workspaceId)
  const cwd = term?.cwd
  const displayCwd = cwd ? (cwd.length > 22 ? '...' + cwd.slice(-20) : cwd) : null

  const [gitBranch, setGitBranch] = useState<string | null>(null)

  useEffect(() => {
    if (!ws?.directory) { setGitBranch(null); return }
    let cancelled = false
    window.electronAPI.git.branch(ws.directory).then((branch) => {
      if (!cancelled) setGitBranch(branch)
    })
    return () => { cancelled = true }
  }, [ws?.directory])

  return (
    <div className="aw-pane-status">
      <span className="aw-pane-status-dot" style={{ background: 'var(--accent)' }} />
      {gitBranch && <span className="aw-pane-status-git">{gitBranch}</span>}
      {displayCwd && <span className="aw-pane-status-text" title={cwd}>{displayCwd}</span>}
      {!displayCwd && !gitBranch && <span className="aw-pane-status-text">bash</span>}
      <span className="aw-pane-status-spacer" />
    </div>
  )
}

function ExpandedTerminal({
  expandedTerminalId,
  onRestoreExpanded,
  onCloseExpanded,
  resizeKey,
}: {
  expandedTerminalId: string
  onRestoreExpanded: () => void
  onCloseExpanded: () => void
  resizeKey: number
}) {
  const term = useWorkspaceStore((s) => s.terminals.find((t) => t.id === expandedTerminalId))

  return (
    <div className="aw-split-view">
      <div className="aw-pane-fullscreen">
        <div className="aw-pane focused">
          <PaneToolbar
            termName={term?.name ?? 'Terminal'}
            onClose={onCloseExpanded}
            onExpand={onRestoreExpanded}
            expandIcon={RESTORE_ICON}
            expandTitle="Restore split view"
          />
          <div className="aw-pane-term">
            <TerminalPane terminalId={expandedTerminalId} visible={true} resizeKey={resizeKey} />
          </div>
        </div>
      </div>
    </div>
  )
}

function SplitPane({ node, expandedTerminalId, onExpand, resizeKey }: {
  node: LayoutNode
  expandedTerminalId: string | null
  onExpand: (id: string | null) => void
  resizeKey: number
}) {
  const { focusedTerminalId, closePaneById, terminals } = useWorkspaceStore(
    useShallow((s) => ({
      focusedTerminalId: s.focusedTerminalId,
      closePaneById: s.closePaneById,
      terminals: s.terminals
    }))
  )

  if (node.type === 'split') {
    const w = node.weights[0]
    return (
      <div className={`aw-split-${node.dir}`} key={node.id}>
        <div style={{ display: 'flex', flex: w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[0].id} node={node.children[0]} expandedTerminalId={expandedTerminalId} onExpand={onExpand} resizeKey={resizeKey} />
        </div>
        <SplitGutter splitNode={node} />
        <div style={{ display: 'flex', flex: 1 - w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[1].id} node={node.children[1]} expandedTerminalId={expandedTerminalId} onExpand={onExpand} resizeKey={resizeKey} />
        </div>
      </div>
    )
  }

  const isFocused = node.terminalId === focusedTerminalId
  const term = terminals.find((t) => t.id === node.terminalId)

  return (
    <PaneDropTarget paneId={node.id} terminalId={node.terminalId}>
      <div className={`aw-pane${isFocused ? ' focused' : ''}`}>
        <PaneToolbar
          termName={term?.name ?? 'Terminal'}
          terminalId={node.terminalId}
          onClose={() => closePaneById(node.id)}
          onExpand={() => onExpand(node.terminalId)}
          expandIcon={EXPAND_ICON}
          expandTitle="Expand to fullscreen"
        />
        <div className="aw-pane-term">
          {node.terminalId && (
            <div
              className="aw-pane-term-drag-handle"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', node.terminalId)
                setTimeout(() => useWorkspaceStore.getState().setDraggedTerminal(node.terminalId), 0)
              }}
              onDragEnd={() => useWorkspaceStore.getState().setDraggedTerminal(null)}
            />
          )}
          <TerminalPane terminalId={node.terminalId} visible={isFocused} resizeKey={resizeKey} />
        </div>
        <PaneStatusBar terminalId={node.terminalId} />
      </div>
    </PaneDropTarget>
  )
}

function SplitView({ workspaceId }: { workspaceId: string }) {
  const layout = useWorkspaceStore((s) => s.layouts[workspaceId])
  const allTerminals = useWorkspaceStore((s) => s.terminals)
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const closePaneById = useWorkspaceStore((s) => s.closePaneById)
  const addTerminal = useWorkspaceStore((s) => s.addTerminal)
  const [expandedTerminalId, setExpandedTerminalId] = useState<string | null>(null)
  const [resizeKey, setResizeKey] = useState(0)
  const rafRef = useRef(0)
  const roRef = useRef<ResizeObserver | null>(null)

  const observeRef = useCallback((el: HTMLDivElement | null) => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0 }
    roRef.current?.disconnect()
    roRef.current = null
    if (!el) return
    const ro = new ResizeObserver(() => {
      // Coalesce bursts (e.g. split-gutter drags) into one bump per frame.
      // The sidebar now slides via transform, so the split area's size changes
      // exactly once per toggle — a single fit — instead of per animation frame.
      if (rafRef.current) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0
        setResizeKey((k) => k + 1)
      })
    })
    ro.observe(el)
    roRef.current = ro
  }, [])

  const wsTerminals = allTerminals.filter((t) => t.workspaceId === workspaceId)

  useEffect(() => {
    if (expandedTerminalId && focusedTerminalId && focusedTerminalId !== expandedTerminalId && wsTerminals.some((t) => t.id === focusedTerminalId)) {
      setExpandedTerminalId(focusedTerminalId)
    }
  }, [focusedTerminalId, expandedTerminalId])

  if (wsTerminals.length === 0) {
    return (
      <div className="aw-empty">
        <div className="aw-empty-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 4H10C6.22876 4 4.34315 4 3.17157 5.17157C2 6.34315 2 8.22876 2 12C2 15.7712 2 17.6569 3.17157 18.8284C4.34315 20 6.22876 20 10 20H14C17.7712 20 19.6569 20 20.8284 18.8284C22 17.6569 22 15.7712 22 12C22 8.22876 22 6.34315 20.8284 5.17157C19.6569 4 17.7712 4 14 4Z" />
            <path d="M7 9L8.83981 10.5858C9.61327 11.2525 10 11.5858 10 12C10 12.4142 9.61327 12.7475 8.83981 13.4142L7 15" />
            <path d="M13 16H17" />
          </svg>
        </div>
        <p className="aw-empty-sub">No terminals open in this workspace</p>
        <AnimatedButton small onClick={() => addTerminal(workspaceId)}>
          New Terminal
        </AnimatedButton>
      </div>
    )
  }

  const isSplit = isSplitLayout(layout)

  if (expandedTerminalId && wsTerminals.some((t) => t.id === expandedTerminalId)) {
    const handleRestoreExpanded = () => {
      setExpandedTerminalId(null)
    }
    const handleCloseExpanded = () => {
      const paneId = layout ? findPaneByTerminal(layout, expandedTerminalId) : null
      if (paneId) closePaneById(paneId)
      setExpandedTerminalId(null)
    }
    return (
      <ExpandedTerminal
        expandedTerminalId={expandedTerminalId}
        onRestoreExpanded={handleRestoreExpanded}
        onCloseExpanded={handleCloseExpanded}
        resizeKey={resizeKey}
      />
    )
  }

  if (isSplit) {
    return (
      <div ref={observeRef} className="aw-split-view">
        <SplitPane node={layout!} expandedTerminalId={expandedTerminalId} onExpand={setExpandedTerminalId} resizeKey={resizeKey} />
      </div>
    )
  }

  return (
    <div ref={observeRef} className="aw-split-view">
      {wsTerminals.map((t) => {
        const isVisible = t.id === focusedTerminalId
        const paneId = layout ? findPaneByTerminal(layout, t.id) : null
        const content = (
          <div className={`aw-pane${isVisible ? ' focused' : ''}`}>
            <PaneToolbar
              termName={t.name}
              terminalId={t.id}
              onClose={() => paneId && closePaneById(paneId)}
              onExpand={() => setExpandedTerminalId(t.id)}
              expandIcon={EXPAND_ICON}
              expandTitle="Expand to fullscreen"
            />
            <div className="aw-pane-term">
              <div
                className="aw-pane-term-drag-handle"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', t.id)
                  setTimeout(() => useWorkspaceStore.getState().setDraggedTerminal(t.id), 0)
                }}
                onDragEnd={() => useWorkspaceStore.getState().setDraggedTerminal(null)}
              />
              <TerminalPane terminalId={t.id} visible={isVisible} resizeKey={resizeKey} />
            </div>
            <PaneStatusBar terminalId={t.id} />
          </div>
        )
        return (
          <div
            key={t.id}
            className="aw-pane-fullscreen"
            style={{
              opacity: isVisible ? 1 : 0,
              pointerEvents: isVisible ? 'auto' : 'none',
              zIndex: isVisible ? 1 : 0
            }}
          >
            {paneId ? (
              <PaneDropTarget paneId={paneId} terminalId={t.id}>
                {content}
              </PaneDropTarget>
            ) : content}
          </div>
        )
      })}
    </div>
  )
}

// Only `workspaceId` matters as a prop, so memoize: App re-renders (e.g. on
// settings changes) must not cascade into the whole terminal-pane tree.
export default React.memo(SplitView)
