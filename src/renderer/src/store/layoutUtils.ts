import { LayoutNode, SplitNode, DropZone } from '../types'

export function genId(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).substring(2, 10)
}

export function makePane(tid: string): LayoutNode {
  return { type: 'pane', id: genId(), terminalId: tid }
}

export function makeSplit(dir: 'h' | 'v', a: LayoutNode, b: LayoutNode): LayoutNode {
  return { type: 'split', id: genId(), dir, children: [a, b], weights: [0.5, 0.5] }
}

export function collectTerminalIds(node: LayoutNode): string[] {
  if (node.type === 'pane') return [node.terminalId]
  return [...collectTerminalIds(node.children[0]), ...collectTerminalIds(node.children[1])]
}

export function collectPaneIds(node: LayoutNode): string[] {
  if (node.type === 'pane') return [node.id]
  return [...collectPaneIds(node.children[0]), ...collectPaneIds(node.children[1])]
}

export function findPaneByTerminal(node: LayoutNode, tid: string): string | null {
  if (node.type === 'pane') return node.terminalId === tid ? node.id : null
  return findPaneByTerminal(node.children[0], tid) || findPaneByTerminal(node.children[1], tid)
}

export function findPaneById(node: LayoutNode, id: string): LayoutNode | null {
  if (node.type === 'pane') return node.id === id ? node : null
  return findPaneById(node.children[0], id) || findPaneById(node.children[1], id)
}

export function replaceNode(root: LayoutNode, targetId: string, fn: (n: LayoutNode) => LayoutNode): LayoutNode {
  if (root.type === 'pane') {
    return root.id === targetId ? fn(root) : root
  }
  return {
    ...root,
    children: [replaceNode(root.children[0], targetId, fn), replaceNode(root.children[1], targetId, fn)]
  }
}

export function replaceSplitNode(root: LayoutNode, targetId: string, fn: (n: SplitNode) => SplitNode): LayoutNode {
  if (root.type === 'split' && root.id === targetId) {
    return fn(root)
  }
  if (root.type === 'split') {
    return {
      ...root,
      children: [replaceSplitNode(root.children[0], targetId, fn), replaceSplitNode(root.children[1], targetId, fn)]
    }
  }
  return root
}

export function findFirstPane(node: LayoutNode): string {
  if (node.type === 'pane') return node.id
  return findFirstPane(node.children[0])
}

export function findLastPane(node: LayoutNode): string {
  if (node.type === 'pane') return node.id
  return findLastPane(node.children[1])
}

export function removeNode(root: LayoutNode, targetId: string): LayoutNode | null {
  if (root.type === 'pane') return root.id === targetId ? null : root
  const [a, b] = root.children
  const na = removeNode(a, targetId)
  const nb = removeNode(b, targetId)
  if (!na && !nb) return null
  if (!na) return nb
  if (!nb) return na
  return { ...root, children: [na, nb] }
}

export function splitAtPane(
  root: LayoutNode,
  targetPaneId: string,
  draggedTid: string,
  zone: DropZone
): { root: LayoutNode; oldPaneId: string | null } {
  const draggedNewPane = makePane(draggedTid)

  let newRoot = replaceNode(root, targetPaneId, (pane) => {
    if (zone === 'left' || zone === 'right') {
      return zone === 'left'
        ? makeSplit('h', draggedNewPane, pane)
        : makeSplit('h', pane, draggedNewPane)
    }
    return zone === 'top'
      ? makeSplit('v', draggedNewPane, pane)
      : makeSplit('v', pane, draggedNewPane)
  })

  const oldPaneId = findPaneByTerminal(root, draggedTid)
  if (oldPaneId && oldPaneId !== targetPaneId) {
    const afterRemove = removeNode(newRoot, oldPaneId)
    if (afterRemove) newRoot = afterRemove
  }

  return { root: newRoot, oldPaneId }
}

export function countPanes(root: LayoutNode): number {
  if (root.type === 'pane') return 1
  return countPanes(root.children[0]) + countPanes(root.children[1])
}
