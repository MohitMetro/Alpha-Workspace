# Graph Report - .  (2026-07-13)

## Corpus Check
- 3 files · ~48,875 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 213 nodes · 269 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- State Management & Types
- Main Process
- App Shell UI
- Web TS Config
- Workspace Layout UI
- Node TS Config
- Runtime Dependencies
- Dev Dependencies
- Build Config
- Package Setup
- CLI Tool
- TS Config Refs
- Preload Script
- Vite Config

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 15 edges
2. `useWorkspaceStore` - 14 edges
3. `compilerOptions` - 13 edges
4. `build` - 9 edges
5. `registerIpcHandlers()` - 7 edges
6. `scripts` - 6 edges
7. `WorkspaceState` - 6 edges
8. `SplitView()` - 4 edges
9. `include` - 4 edges
10. `lib` - 4 edges

## Surprising Connections (you probably didn't know these)
- `WorkspaceSidebar()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/WorkspaceSidebar.tsx → src/renderer/src/store/workspaceStore.ts
- `AppContent()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/App.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitGutter()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitPane()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts
- `TerminalTabs()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/TerminalTabs.tsx → src/renderer/src/store/workspaceStore.ts

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "State Management & Types"
Cohesion: 0.08
Nodes (19): SettingsDialogProps, defaultSettings, genId(), Listener, listeners, makePane(), makeSplit(), WorkspaceState (+11 more)

### Community 1 - "Main Process"
Cohesion: 0.14
Nodes (20): createWindow(), ensureWorkspacesFile(), loadIcon(), readWorkspaces(), registerIpcHandlers(), resolveIconSource(), setupLinuxIcon(), userDataPath (+12 more)

### Community 2 - "App Shell UI"
Cohesion: 0.12
Nodes (13): AppContent(), ConfirmDialog(), ConfirmDialogProps, Logo(), LogoProps, Toast, TOAST_ICONS, ToastContext (+5 more)

### Community 3 - "Web TS Config"
Cohesion: 0.10
Nodes (20): DOM, DOM.Iterable, ESNext, src/renderer/src/**/*, compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop (+12 more)

### Community 4 - "Workspace Layout UI"
Cohesion: 0.11
Nodes (17): electron.vite.config.ts, src/main/**/*, src/preload/**/*, compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop, forceConsistentCasingInFileNames (+9 more)

### Community 5 - "Node TS Config"
Cohesion: 0.12
Nodes (17): electron, node-pty, dependencies, electron, node-pty, react, react-dom, uuid (+9 more)

### Community 6 - "Runtime Dependencies"
Cohesion: 0.12
Nodes (17): electron-builder, electron-vite, devDependencies, electron-builder, electron-vite, @types/node, @types/react, @types/react-dom (+9 more)

### Community 7 - "Dev Dependencies"
Cohesion: 0.13
Nodes (15): build, appId, directories, extraResources, files, linux, mac, productName (+7 more)

### Community 8 - "Build Config"
Cohesion: 0.25
Nodes (11): findPaneId(), getDropZone(), isSplitLayout(), PaneDropTarget(), SplitGutter(), SplitPane(), SplitView(), TerminalTabs() (+3 more)

### Community 9 - "Package Setup"
Cohesion: 0.15
Nodes (12): bin, alpha-workspace, description, main, name, scripts, build, dev (+4 more)

### Community 10 - "CLI Tool"
Cohesion: 0.29
Nodes (5): appDir, args, child, path, { spawn }

### Community 11 - "TS Config Refs"
Cohesion: 0.40
Nodes (3): terminalCache, TerminalPaneProps, XTERM_THEMES

## Knowledge Gaps
- **100 isolated node(s):** `path`, `{ spawn }`, `appDir`, `args`, `child` (+95 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Node TS Config` to `Package Setup`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `Runtime Dependencies` to `Package Setup`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Why does `build` connect `Dev Dependencies` to `Package Setup`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `path`, `{ spawn }`, `appDir` to the rest of the system?**
  _100 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `State Management & Types` be split into smaller, more focused modules?**
  _Cohesion score 0.08377896613190731 - nodes in this community are weakly interconnected._
- **Should `Main Process` be split into smaller, more focused modules?**
  _Cohesion score 0.14130434782608695 - nodes in this community are weakly interconnected._
- **Should `App Shell UI` be split into smaller, more focused modules?**
  _Cohesion score 0.12121212121212122 - nodes in this community are weakly interconnected._