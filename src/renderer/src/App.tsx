import { useEffect } from 'react'
import { useWorkspaceStore } from './store/workspaceStore'
import WorkspaceSidebar from './components/WorkspaceSidebar'
import TerminalTabs from './components/TerminalTabs'
import SplitView from './components/SplitView'

export default function App() {
  const { loadWorkspaces, workspaces, activeWorkspaceId, addTerminal } = useWorkspaceStore()

  useEffect(() => {
    loadWorkspaces()
  }, [loadWorkspaces])

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)
  const hasLayout = activeWorkspaceId && useWorkspaceStore.getState().layouts[activeWorkspaceId]

  return (
    <div className="app-layout">
      <WorkspaceSidebar />
      <div className="main-area">
        {!activeWorkspace ? (
          <div className="empty-state">
            <div className="icon">~</div>
            <h2>Alpha Workspace</h2>
            <p>Create a workspace to get started</p>
          </div>
        ) : !hasLayout ? (
          <div className="empty-state">
            <div className="icon">&gt;_</div>
            <h2>{activeWorkspace.name}</h2>
            <p>No terminals open in this workspace</p>
            <button onClick={() => activeWorkspaceId && addTerminal(activeWorkspaceId)}>
              Open Terminal
            </button>
          </div>
        ) : (
          <>
            <TerminalTabs />
            <SplitView workspaceId={activeWorkspaceId!} />
          </>
        )}
      </div>
    </div>
  )
}
