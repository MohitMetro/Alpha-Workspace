import { useRef, useState, useCallback, useEffect } from 'react'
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
    setZone(getDropZone(cx, cy, rect.width, rect.height))
    e.preventDefault()
  }, [])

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
  const termName = term?.name ?? 'Terminal'
  const badgeColor = 'var(--accent)'

  return (
    <PaneDropTarget paneId={node.id} terminalId={node.terminalId}>
      <div className={`pane-container${isFocused ? ' focused' : ''}`}>
        <div className="pane-toolbar">
          <span className="pane-badge" style={{ background: badgeColor }} />
          <span className="pane-toolbar-label">{termName}</span>
          <span className="pane-toolbar-dir">~</span>
          <div className="pane-toolbar-actions">
            <button
              className="pane-btn pane-expand-btn"
              onClick={() => onExpand(node.terminalId)}
              title="Expand to fullscreen"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 5V2h3M10 7v3H7M2 7v3h3M10 5V2H7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              className="pane-btn pane-close-btn"
              onClick={() => closePaneById(node.id)}
              title="Close terminal pane"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        <div className="pane-terminal">
          <TerminalPane terminalId={node.terminalId} visible={isFocused} />
        </div>
        <div className="pane-statusbar">
          <span className="pane-status-badge" style={{ background: badgeColor }} />
          <span className="pane-status-text">auto</span>
        </div>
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
    const term = wsTerminals.find((t) => t.id === expandedTerminalId)
    const handleCloseExpanded = () => {
      const paneId = layout ? findPaneId(layout, expandedTerminalId) : null
      if (paneId) closePaneById(paneId)
      setExpandedTerminalId(null)
    }
    const badgeColor = 'var(--accent)'
    return (
      <div className="split-view">
        <div className="pane-fullscreen">
          <div className="pane-container focused">
            <div className="pane-toolbar">
              <span className="pane-badge" style={{ background: badgeColor }} />
              <span className="pane-toolbar-label">{term?.name ?? 'Terminal'}</span>
              <span className="pane-toolbar-dir">~</span>
              <div className="pane-toolbar-actions" style={{ opacity: 1 }}>
                <button
                  className="pane-btn pane-expand-btn"
                  onClick={() => setExpandedTerminalId(null)}
                  title="Restore split view"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <rect x="1" y="1" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
                    <rect x="7" y="1" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
                    <rect x="1" y="7" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
                    <rect x="7" y="7" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
                  </svg>
                </button>
                <button
                  className="pane-btn pane-close-btn"
                  onClick={handleCloseExpanded}
                  title="Close terminal pane"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="pane-terminal">
              <TerminalPane terminalId={expandedTerminalId} visible={true} />
            </div>
            <div className="pane-statusbar">
              <span className="pane-status-badge" style={{ background: badgeColor }} />
              <span className="pane-status-text">auto</span>
            </div>
          </div>
        </div>
      </div>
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
        const badgeColor = 'var(--accent)'
        const content = (
          <div className={`pane-container${isVisible ? ' focused' : ''}`}>
            <div className="pane-toolbar">
              <span className="pane-badge" style={{ background: badgeColor }} />
              <span className="pane-toolbar-label">{t.name}</span>
              <span className="pane-toolbar-dir">~</span>
              <div className="pane-toolbar-actions">
                <button
                  className="pane-btn pane-expand-btn"
                  onClick={() => setExpandedTerminalId(t.id)}
                  title="Expand to fullscreen"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2 5V2h3M10 7v3H7M2 7v3h3M10 5V2H7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  className="pane-btn pane-close-btn"
                  onClick={() => paneId && closePaneById(paneId)}
                  title="Close terminal pane"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="pane-terminal">
              <TerminalPane terminalId={t.id} visible={isVisible} />
            </div>
            <div className="pane-statusbar">
              <span className="pane-status-badge" style={{ background: badgeColor }} />
              <span className="pane-status-text">auto</span>
            </div>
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
