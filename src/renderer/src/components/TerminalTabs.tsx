import { useWorkspaceStore } from '../store/workspaceStore'

export default function TerminalTabs() {
  const { terminals, activeWorkspaceId, addTerminal, removeTerminal, setDraggedTerminal, renameTerminal, focusTerminal, focusedTerminalId } =
    useWorkspaceStore()

  const wsTerminals = terminals.filter((t) => t.workspaceId === activeWorkspaceId)

  const handleAdd = () => {
    if (activeWorkspaceId) addTerminal(activeWorkspaceId)
  }

  const handleDoubleClick = (id: string, name: string) => {
    const newName = prompt('Rename terminal:', name)
    if (newName?.trim()) renameTerminal(id, newName.trim())
  }

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggedTerminal(id)
  }

  const handleDragEnd = () => {
    setDraggedTerminal(null)
  }

  return (
    <div className="tab-bar">
      {wsTerminals.map((t) => (
        <div
          key={t.id}
          className={`tab-item${focusedTerminalId === t.id ? ' active' : ''}`}
          draggable
          onClick={() => focusTerminal(t.id)}
          onDragStart={(e) => handleDragStart(e, t.id)}
          onDragEnd={handleDragEnd}
          onDoubleClick={() => handleDoubleClick(t.id, t.name)}
        >
          <span className="tab-name">{t.name}</span>
          <button
            className="tab-close"
            onClick={(e) => { e.stopPropagation(); removeTerminal(t.id) }}
          >
            ×
          </button>
        </div>
      ))}
      <button className="tab-add-btn" onClick={handleAdd} title="New terminal">+</button>
      <span className="tab-spacer" />
    </div>
  )
}
