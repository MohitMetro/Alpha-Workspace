import { useRef, useState, useCallback } from 'react'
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

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const gutter = gutterRef.current
    if (!gutter) return
    const parent = gutter.parentElement
    if (!parent) return

    const parentRect = parent.getBoundingClientRect()
    const isHorizontal = splitNode.dir === 'h'
    const totalSize = isHorizontal ? parentRect.width : parentRect.height

    setDragging(true)

    const onMouseMove = (e: MouseEvent) => {
      const pos = isHorizontal ? e.clientX - parentRect.left : e.clientY - parentRect.top
      const ratio = Math.max(0.1, Math.min(0.9, pos / totalSize))
      setSplitWeight(splitNode.id, ratio)
    }

    const onMouseUp = () => {
      setDragging(false)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'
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

function SplitPane({ node, terminalSet }: { node: LayoutNode; terminalSet: Set<string> }) {
  const focusedTerminalId = useWorkspaceStore((s) => s.focusedTerminalId)
  const closePaneById = useWorkspaceStore((s) => s.closePaneById)
  terminalSet.add(node.type === 'pane' ? node.terminalId : '')

  if (node.type === 'split') {
    const w = node.weights[0]
    return (
      <div className={`split-${node.dir}`} key={node.id}>
        <div style={{ display: 'flex', flex: w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[0].id} node={node.children[0]} terminalSet={terminalSet} />
        </div>
        <SplitGutter splitNode={node} />
        <div style={{ display: 'flex', flex: 1 - w, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
          <SplitPane key={node.children[1].id} node={node.children[1]} terminalSet={terminalSet} />
        </div>
      </div>
    )
  }

  const isFocused = node.terminalId === focusedTerminalId

  return (
    <PaneDropTarget paneId={node.id} terminalId={node.terminalId}>
      <div className="pane-container">
        <div className="pane-toolbar">
          <button
            className="pane-close-btn"
            onClick={() => closePaneById(node.id)}
            title="Close terminal pane"
          >
            ×
          </button>
        </div>
        <div className="pane-terminal">
          <TerminalPane terminalId={node.terminalId} visible={isFocused} />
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

  if (isSplit) {
    const terminalSet = new Set<string>()
    return (
      <div className="split-view">
        <SplitPane node={layout!} terminalSet={terminalSet} />
      </div>
    )
  }

  return (
    <div className="split-view">
      {wsTerminals.map((t) => {
        const isVisible = t.id === focusedTerminalId
        const paneId = layout ? findPaneId(layout, t.id) : null
        const content = (
          <div className="pane-container">
            <div className="pane-toolbar">
              <button
                className="pane-close-btn"
                onClick={() => paneId && closePaneById(paneId)}
                title="Close terminal pane"
              >
                ×
              </button>
            </div>
            <div className="pane-terminal">
              <TerminalPane terminalId={t.id} visible={isVisible} />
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
