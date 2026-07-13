# Graph Report - Alpha-Workspace  (2026-07-14)

## Corpus Check
- 27 files · ~1,357,018 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 257 nodes · 309 edges · 23 communities (14 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6ad9d798`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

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
- Refined macOS UI Enhancement (dark-only)
- tsconfig.json
- graphify.md
- graphify.md
- Graphify Workflow
- Renderer Entry HTML

## God Nodes (most connected - your core abstractions)
1. `useWorkspaceStore` - 18 edges
2. `compilerOptions` - 15 edges
3. `compilerOptions` - 13 edges
4. `Alpha Workspace` - 13 edges
5. `Refined macOS UI Enhancement (dark-only)` - 10 edges
6. `build` - 9 edges
7. `registerIpcHandlers()` - 7 edges
8. `scripts` - 6 edges
9. `WorkspaceState` - 6 edges
10. `SplitView()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `SettingsDialog()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SettingsDialog.tsx → src/renderer/src/store/workspaceStore.ts
- `AppContent()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/App.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitGutter()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts
- `SplitPane()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/SplitView.tsx → src/renderer/src/store/workspaceStore.ts
- `TerminalPane()` --calls--> `useWorkspaceStore`  [EXTRACTED]
  src/renderer/src/components/TerminalPane.tsx → src/renderer/src/store/workspaceStore.ts

## Import Cycles
- None detected.

## Communities (23 total, 9 thin omitted)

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
Nodes (20): compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop, forceConsistentCasingInFileNames, jsx, lib, module (+12 more)

### Community 4 - "Electron Builder Config"
Cohesion: 0.11
Nodes (19): electron, electron-builder, electron-vite, devDependencies, electron, electron-builder, electron-vite, @types/node (+11 more)

### Community 5 - "Split Pane & Layout Management"
Cohesion: 0.18
Nodes (15): findPaneId(), getDropZone(), isSplitLayout(), PaneDropTarget(), SplitGutter(), SplitPane(), SplitView(), terminalCache (+7 more)

### Community 6 - "Main/Preload TypeScript Config"
Cohesion: 0.11
Nodes (17): compilerOptions, allowSyntheticDefaultImports, composite, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+9 more)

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

### Community 11 - "TypeScript Project Config"
Cohesion: 0.08
Nodes (23): Alpha Workspace, Architecture, Building for Distribution, Contributing, Development Notes, Download, Features, Getting Started (+15 more)

### Community 17 - "Refined macOS UI Enhancement (dark-only)"
Cohesion: 0.18
Nodes (10): A. Design tokens — `styles.css :root`, B. Sidebar refinement (CSS + tiny JSX), C. Tab bar refinement (CSS), D. Pane chrome refinement (CSS), E. Empty / welcome states (CSS + small JSX in `App.tsx`), F. Micro-polish (CSS), Files touched, Refined macOS UI Enhancement (dark-only) (+2 more)

## Knowledge Gaps
- **133 isolated node(s):** `path`, `{ spawn }`, `appDir`, `args`, `child` (+128 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `devDependencies` connect `Electron Builder Config` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Why does `build` connect `Electron Packaging Specs` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `dependencies` connect `Runtime Dependencies (node-pty/React)` to `Package Manifest (package.json)`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `path`, `{ spawn }`, `appDir` to the rest of the system?**
  _133 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Settings & Workspace Store` be split into smaller, more focused modules?**
  _Cohesion score 0.0855614973262032 - nodes in this community are weakly interconnected._
- **Should `Main Process & Window Setup` be split into smaller, more focused modules?**
  _Cohesion score 0.14130434782608695 - nodes in this community are weakly interconnected._
- **Should `App Shell & Confirmation Modals` be split into smaller, more focused modules?**
  _Cohesion score 0.11688311688311688 - nodes in this community are weakly interconnected._