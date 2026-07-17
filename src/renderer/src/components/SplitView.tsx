import React, { useRef, useState, useCallback, useEffect } from 'react'
import { LayoutNode, SplitNode, DropZone } from '../types'
import { useWorkspaceStore } from '../store/workspaceStore'
import TerminalPane from './TerminalPane'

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
      className="pane-drop-target"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {children}
      {draggedTerminalId && (
        <div
          className="pane-drop-catcher"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        />
      )}
      {showOverlay && <div className={`drop-overlay drop-${zone}`} />}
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

    // Grab the flex children on either side of the gutter so we can resize them
    // directly during the drag instead of round-tripping through the store.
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
      // Write flex weights straight to the DOM during the drag. Committing to the
      // store on every mousemove re-rendered the whole split tree (and every
      // terminal in it) per frame, which is what made dragging feel laggy.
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
      // Commit the final ratio once so the store stays the source of truth.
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
      className={`split-gutter${dragging ? ' dragging' : ''}`}
      onMouseDown={handleMouseDown}
    />
  )
}

function findPaneId(layout: LayoutNode, terminalId: string): string | null {
  if (layout.type === 'pane') return layout.terminalId === terminalId ? layout.id : null
  return findPaneId(layout.children[0], terminalId) || findPaneId(layout.children[1], terminalId)
}

function isSplitLayout(node: LayoutNode | undefined): boolean {
  return node?.type === 'split'
}

function countPanes(node: LayoutNode): number {
  if (node.type === 'pane') return 1
  return countPanes(node.children[0]) + countPanes(node.children[1])
}

const EXPAND_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M2 5V2h3M10 7v3H7M2 7v3h3M10 5V2H7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const RESTORE_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <rect x="1" y="1" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
    <rect x="7" y="1" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
    <rect x="1" y="7" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
    <rect x="7" y="7" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
  </svg>
)

const CLOSE_ICON = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
)

function PaneToolbar({
  termName,
  onClose,
  onExpand,
  expandIcon,
  expandTitle,
  terminalId,
  children,
}: {
  termName: string
  onClose: () => void
  onExpand: () => void
  expandIcon: React.ReactNode
  expandTitle: string
  terminalId?: string
  children?: React.ReactNode
}) {
  const setDraggedTerminal = useWorkspaceStore((s) => s.setDraggedTerminal)

  const handleDragStart = (e: React.DragEvent) => {
    if (!terminalId) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', terminalId)
    // Defer the state update so the browser locks in the native drag operation
    // (and drag image) before the drop-catcher overlay mounts. Setting it
    // synchronously covers the source node mid-dragstart and cancels the drag.
    setTimeout(() => setDraggedTerminal(terminalId), 0)
  }

  const handleDragEnd = () => {
    setDraggedTerminal(null)
  }

  return (
    <div
      className="pane-toolbar"
      draggable={!!terminalId}
      onDragStart={terminalId ? handleDragStart : undefined}
      onDragEnd={terminalId ? handleDragEnd : undefined}
    >
      <span className="pane-badge" style={{ background: 'var(--accent)' }} />
      {termName ? <span className="pane-toolbar-label">{termName}</span> : null}
      {children}
      <div className="pane-toolbar-actions">
        <button className="pane-btn pane-expand-btn" onClick={onExpand} title={expandTitle}>
          {expandIcon}
        </button>
        <button className="pane-btn pane-close-btn" onClick={onClose} title="Close terminal pane">
          {CLOSE_ICON}
        </button>
      </div>
    </div>
  )
}

function PaneStatusBar({ terminalId, paneCount }: { terminalId: string; paneCount: number }) {
  const terminals = useWorkspaceStore((s) => s.terminals)
  const allWorkspaces = useWorkspaceStore((s) => s.workspaces)
  const term = terminals.find((t) => t.id === terminalId)
  const ws = allWorkspaces.find((w) => w.id === term?.workspaceId)
  const cwd = term?.cwd
  const displayCwd = cwd ? (cwd.length > 20 ? '...' + cwd.slice(-18) : cwd) : null

  const [gitBranch, setGitBranch] = useState<string | null>(null)

  useEffect(() => {
    if (!ws?.path) { setGitBranch(null); return }
    let cancelled = false
    window.electronAPI.git.branch(ws.path).then((branch) => {
      if (!cancelled) setGitBranch(branch)
    })
    return () => { cancelled = true }
  }, [ws?.path])

  return (
    <div className="pane-statusbar">
      <span className="pane-status-badge" style={{ background: 'var(--accent)' }} />
      {gitBranch && <span className="pane-status-git">{gitBranch}</span>}
      {displayCwd && <span className="pane-status-text" title={cwd}>{displayCwd}</span>}
      {!displayCwd && !gitBranch && <span className="pane-status-text">bash</span>}
      <span className="pane-status-spacer" />
      <span className="pane-status-count">{paneCount} pane{paneCount !== 1 ? 's' : ''}</span>
    </div>
  )
}

function ExpandedTerminal({
  expandedTerminalId,
  onCloseExpanded,
}: {
  expandedTerminalId: string
  onCloseExpanded: () => void
}) {
  const term = useWorkspaceStore((s) => s.terminals.find((t) => t.id === expandedTerminalId))

  return (
    <div className="split-view">
      <div className="pane-fullscreen expanded">
        <div className="pane-container focused">
          <PaneToolbar
            termName={term?.name ?? 'Terminal'}
            onClose={onCloseExpanded}
            onExpand={onCloseExpanded}
            expandIcon={RESTORE_ICON}
            expandTitle="Restore split view"
          />
          <div className="pane-terminal">
            <TerminalPane terminalId={expandedTerminalId} visible={true} />
          </div>
        </div>
      </div>
    </div>
  )
}

function SplitPane({ node, expandedTerminalId, onExpand }: {
  node: LayoutNode
  expandedTerminalId: string | null
  onExpand: (id: string | null) => void
}) {
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const closePaneById = useWorkspaceStore((s) => s.closePaneById)
  const terminals = useWorkspaceStore((s) => s.terminals)

  if (node.type === 'split') {
    const w = node.weights[0]
    return (
      <div className={`split-${node.dir}`} key={node.id}>
        <div style={{ display: 'flex', flex: w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[0].id} node={node.children[0]} expandedTerminalId={expandedTerminalId} onExpand={onExpand} />
        </div>
        <SplitGutter splitNode={node} />
        <div style={{ display: 'flex', flex: 1 - w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[1].id} node={node.children[1]} expandedTerminalId={expandedTerminalId} onExpand={onExpand} />
        </div>
      </div>
    )
  }

  const isFocused = node.terminalId === focusedTerminalId
  const term = terminals.find((t) => t.id === node.terminalId)

  return (
    <PaneDropTarget paneId={node.id} terminalId={node.terminalId}>
      <div className={`pane-container${isFocused ? ' focused' : ''}`}>
        <PaneToolbar
          termName={term?.name ?? 'Terminal'}
          terminalId={node.terminalId}
          onClose={() => closePaneById(node.id)}
          onExpand={() => onExpand(node.terminalId)}
          expandIcon={EXPAND_ICON}
          expandTitle="Expand to fullscreen"
        />
        <div className="pane-terminal">
          <TerminalPane terminalId={node.terminalId} visible={isFocused} />
        </div>
        <PaneStatusBar terminalId={node.terminalId} paneCount={1} />
      </div>
    </PaneDropTarget>
  )
}

export default function SplitView({ workspaceId }: { workspaceId: string }) {
  const layout = useWorkspaceStore((s) => s.layouts[workspaceId])
  const allTerminals = useWorkspaceStore((s) => s.terminals)
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const closePaneById = useWorkspaceStore((s) => s.closePaneById)
  const [expandedTerminalId, setExpandedTerminalId] = useState<string | null>(null)

  const wsTerminals = allTerminals.filter((t) => t.workspaceId === workspaceId)

  // When expanded, keep the expanded terminal in sync with the focused terminal
  // so that switching via the main tab bar works.
  useEffect(() => {
    if (expandedTerminalId && focusedTerminalId && focusedTerminalId !== expandedTerminalId && wsTerminals.some((t) => t.id === focusedTerminalId)) {
      setExpandedTerminalId(focusedTerminalId)
    }
  }, [focusedTerminalId, expandedTerminalId])

  if (wsTerminals.length === 0) {
    return (
      <div className="empty-state">
        <div className="icon">&gt;_</div>
        <p>No terminals open</p>
      </div>
    )
  }

  const isSplit = isSplitLayout(layout)

  if (expandedTerminalId && wsTerminals.some((t) => t.id === expandedTerminalId)) {
    const handleCloseExpanded = () => {
      const paneId = layout ? findPaneId(layout, expandedTerminalId) : null
      if (paneId) closePaneById(paneId)
      setExpandedTerminalId(null)
    }
    return (
      <ExpandedTerminal
        expandedTerminalId={expandedTerminalId}
        onCloseExpanded={handleCloseExpanded}
      />
    )
  }

  if (isSplit) {
    return (
      <div className="split-view">
        <SplitPane node={layout!} expandedTerminalId={expandedTerminalId} onExpand={setExpandedTerminalId} />
      </div>
    )
  }

  return (
    <div className="split-view">
      {wsTerminals.map((t) => {
        const isVisible = t.id === focusedTerminalId
        const paneId = layout ? findPaneId(layout, t.id) : null
        const content = (
          <div className={`pane-container${isVisible ? ' focused' : ''}`}>
            <PaneToolbar
              termName={t.name}
              terminalId={t.id}
              onClose={() => paneId && closePaneById(paneId)}
              onExpand={() => setExpandedTerminalId(t.id)}
              expandIcon={EXPAND_ICON}
              expandTitle="Expand to fullscreen"
            />
            <div className="pane-terminal">
              <TerminalPane terminalId={t.id} visible={isVisible} />
            </div>
            <PaneStatusBar terminalId={t.id} paneCount={layout ? countPanes(layout) : 1} />
          </div>
        )
        return (
          <div
            key={t.id}
            className="pane-fullscreen"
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
