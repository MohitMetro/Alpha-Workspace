# Graph Report - c:\Users\Mohit Makadia\OneDrive\Documents\Personal\Alpha-Workspace  (2026-07-14)

## Corpus Check
- 20 files · ~49,676 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 218 nodes · 276 edges · 17 communities (12 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 1,200 input · 300 output

## Community Hubs (Navigation)
- Settings & Workspace Store
- Main Process & Window Setup
- App Shell & Confirmation Modals
- Web Compiler Config
- Electron Builder Config
- Split Pane & Layout Management
- Main/Preload TypeScript Config
- Runtime Dependencies (node-pty/React)
- Electron Packaging Specs
- Package Manifest (package.json)
- Electron Entry Script (cli.js)
- TypeScript Project Config
- Graphify Agent Rules & Workflows
- Project Documentation & HTML Entry
- Electron Preload API Bridge
- UI Refinement Plans

## God Nodes (most connected - your core abstractions)
1. `useWorkspaceStore` - 18 edges
2. `compilerOptions` - 15 edges
3. `compilerOptions` - 13 edges
4. `build` - 9 edges
5. `registerIpcHandlers()` - 7 edges
6. `scripts` - 6 edges
7. `WorkspaceState` - 6 edges
8. `include` - 4 edges
9. `lib` - 4 edges
10. `SplitView()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `SettingsDialog()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SettingsDialog.tsx → src/renderer/src/store/workspaceStore.ts
- `Alpha Workspace Documentation` ----> `Renderer Entry HTML`  [EXTRACTED]
  README.md → src/renderer/index.html
- `AppContent()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/App.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitGutter()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitPane()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts

## Import Cycles
- None detected.

## Communities (17 total, 5 thin omitted)

### Community 0 - "Settings & Workspace Store"
Cohesion: 0.09
Nodes (20): SettingsDialog(), SettingsDialogProps, defaultSettings, genId(), Listener, listeners, makePane(), makeSplit() (+12 more)

### Community 1 - "Main Process & Window Setup"
Cohesion: 0.14
Nodes (20): createWindow(), ensureWorkspacesFile(), loadIcon(), readWorkspaces(), registerIpcHandlers(), resolveIconSource(), setupLinuxIcon(), userDataPath (+12 more)

### Community 2 - "App Shell & Confirmation Modals"
Cohesion: 0.12
Nodes (12): AppContent(), ConfirmDialog(), ConfirmDialogProps, LogoProps, Toast, TOAST_ICONS, ToastContext, ToastContextValue (+4 more)

### Community 3 - "Web Compiler Config"
Cohesion: 0.10
Nodes (20): DOM, DOM.Iterable, ESNext, src/renderer/src/**/*, compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop (+12 more)

### Community 4 - "Electron Builder Config"
Cohesion: 0.11
Nodes (19): electron, electron-builder, electron-vite, devDependencies, electron, electron-builder, electron-vite, @types/node (+11 more)

### Community 5 - "Split Pane & Layout Management"
Cohesion: 0.18
Nodes (15): findPaneId(), getDropZone(), isSplitLayout(), PaneDropTarget(), SplitGutter(), SplitPane(), SplitView(), terminalCache (+7 more)

### Community 6 - "Main/Preload TypeScript Config"
Cohesion: 0.11
Nodes (17): electron.vite.config.ts, src/main/**/*, src/preload/**/*, compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop, forceConsistentCasingInFileNames (+9 more)

### Community 7 - "Runtime Dependencies (node-pty/React)"
Cohesion: 0.13
Nodes (15): node-pty, dependencies, node-pty, react, react-dom, uuid, @xterm/addon-fit, @xterm/xterm (+7 more)

### Community 8 - "Electron Packaging Specs"
Cohesion: 0.13
Nodes (15): build, appId, directories, extraResources, files, linux, mac, productName (+7 more)

### Community 9 - "Package Manifest (package.json)"
Cohesion: 0.15
Nodes (12): bin, alpha-workspace, description, main, name, scripts, build, dev (+4 more)

### Community 10 - "Electron Entry Script (cli.js)"
Cohesion: 0.29
Nodes (5): appDir, args, child, path, { spawn }

## Knowledge Gaps
- **105 isolated node(s):** `path`, `{ spawn }`, `appDir`, `args`, `child` (+100 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `devDependencies` connect `Electron Builder Config` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Why does `build` connect `Electron Packaging Specs` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Why does `dependencies` connect `Runtime Dependencies (node-pty/React)` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **What connects `path`, `{ spawn }`, `appDir` to the rest of the system?**
  _105 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Settings & Workspace Store` be split into smaller, more focused modules?**
  _Cohesion score 0.0855614973262032 - nodes in this community are weakly interconnected._
- **Should `Main Process & Window Setup` be split into smaller, more focused modules?**
  _Cohesion score 0.14130434782608695 - nodes in this community are weakly interconnected._
- **Should `App Shell & Confirmation Modals` be split into smaller, more focused modules?**
  _Cohesion score 0.11688311688311688 - nodes in this community are weakly interconnected._