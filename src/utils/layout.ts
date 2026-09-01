import type { LayoutNode } from '../types'

export function collectTerminalIds(node: LayoutNode | null): string[] {
  if (!node) return []
  if (node.type === 'leaf') return [node.terminalId]
  return [...collectTerminalIds(node.first), ...collectTerminalIds(node.second)]
}

export function countLeaves(node: LayoutNode | null): number {
  if (!node) return 0
  if (node.type === 'leaf') return 1
  return countLeaves(node.first) + countLeaves(node.second)
}

export function findLeaf(node: LayoutNode | null, id: string): LayoutNode | null {
  if (!node) return null
  if (node.type === 'leaf') return node.terminalId === id ? node : null
  return findLeaf(node.first, id) ?? findLeaf(node.second, id)
}

export function removeTerminal(node: LayoutNode | null, id: string): LayoutNode | null {
  if (!node) return null
  if (node.type === 'leaf') return node.terminalId === id ? null : node
  const left = removeTerminal(node.first, id)
  const right = removeTerminal(node.second, id)
  if (!left) return right
  if (!right) return left
  return { ...node, first: left, second: right }
}

export function replaceTerminal(node: LayoutNode | null, oldId: string, newId: string): LayoutNode | null {
  if (!node) return null
  if (node.type === 'leaf') return node.terminalId === oldId ? { type: 'leaf', terminalId: newId } : node
  return { ...node, first: replaceTerminal(node.first, oldId, newId)!, second: replaceTerminal(node.second, oldId, newId)! }
}

export function insertSplit(
  root: LayoutNode | null,
  targetId: string | null,
  newId: string,
  direction: 'horizontal' | 'vertical'
): LayoutNode {
  const leaf: LayoutNode = { type: 'leaf', terminalId: newId }
  if (!root) return leaf
  if (!targetId) {
    // append to rightmost leaf
    return { type: 'split', direction, ratio: 0.5, first: root, second: leaf }
  }
  const helper = (n: LayoutNode): LayoutNode => {
    if (n.type === 'leaf') {
      if (n.terminalId === targetId) {
        return { type: 'split', direction, ratio: 0.5, first: n, second: leaf }
      }
      return n
    }
    return { ...n, first: helper(n.first), second: helper(n.second) }
  }
  return helper(root)
}

export function updateRatio(
  node: LayoutNode | null,
  path: number[], // 0 = first, 1 = second
  ratio: number
): LayoutNode | null {
  if (!node) return null
  if (path.length === 0) {
    if (node.type === 'split') return { ...node, ratio: Math.min(0.85, Math.max(0.15, ratio)) }
    return node
  }
  if (node.type === 'leaf') return node
  const [head, ...rest] = path
  if (head === 0) return { ...node, first: updateRatio(node.first, rest, ratio)! }
  return { ...node, second: updateRatio(node.second, rest, ratio)! }
}

// Normalize layout after removals - ensure no orphan splits
export function normalizeLayout(node: LayoutNode | null): LayoutNode | null {
  if (!node) return null
  if (node.type === 'leaf') return node
  const a = normalizeLayout(node.first)
  const b = normalizeLayout(node.second)
  if (!a) return b
  if (!b) return a
  return { ...node, first: a, second: b }
}

export function moveTerminal(layout: LayoutNode | null, draggedId: string, targetId: string, position: 'left' | 'right' | 'top' | 'bottom' | 'center'): LayoutNode | null {
  if (draggedId === targetId) return layout
  const without = removeTerminal(layout, draggedId)
  if (!without) return { type: 'leaf', terminalId: draggedId }
  // inserts relative to target
  const direction: 'horizontal' | 'vertical' = position === 'left' || position === 'right' ? 'horizontal' : 'vertical'
  // Build helper to insert beside target
  const insert = (n: LayoutNode): LayoutNode => {
    if (n.type === 'leaf') {
      if (n.terminalId === targetId) {
        const draggedLeaf: LayoutNode = { type: 'leaf', terminalId: draggedId }
        if (position === 'center') {
          // replace target with dragged? Instead create split with both as leaves? For 'center' we just create split same as right
          return { type: 'split', direction: 'horizontal', ratio: 0.5, first: n, second: draggedLeaf }
        }
        const first = position === 'left' || position === 'top' ? draggedLeaf : n
        const second = position === 'left' || position === 'top' ? n : draggedLeaf
        return { type: 'split', direction, ratio: 0.5, first, second }
      }
      return n
    }
    return { ...n, first: insert(n.first), second: insert(n.second) }
  }
  return insert(without)
}
