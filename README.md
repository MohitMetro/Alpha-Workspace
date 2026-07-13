# Alpha Workspace

A modern, high-performance terminal workspace manager. Built with Electron, React, and TypeScript — Alpha Workspace provides a native desktop experience for managing multiple isolated workspaces with split-pane terminals, persistent sessions, and a polished glass-morphism UI.

<p align="center">
  <img src="preview.png" alt="Alpha Workspace screenshot" width="800">
</p>

<p align="center">
  <a href="https://github.com/MohitMetro/Alpha-Workspace/releases/tag/v0.1.0-beta"><img src="https://img.shields.io/badge/release-v0.1.0--beta-7c3aed?style=flat-square" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-06b6d4?style=flat-square" alt="License"></a>
  <a href="#"><img src="https://img.shields.io/badge/electron-33-9f7bea?style=flat-square&logo=electron" alt="Electron"></a>
  <a href="#"><img src="https://img.shields.io/badge/typescript-5.6-3178c6?style=flat-square&logo=typescript" alt="TypeScript"></a>
  <a href="#"><img src="https://img.shields.io/badge/react-18-61dafb?style=flat-square&logo=react" alt="React"></a>
</p>

---

## Download

| Platform | Format | Link |
|----------|--------|------|
| <img src="https://img.icons8.com/color/16/linux--v1.png" height="16" valign="middle"> Linux | AppImage | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.1.0-beta/alpha-workspace-0.1.0-beta-linux-x64.AppImage) |
| <img src="https://img.icons8.com/color/16/linux--v1.png" height="16" valign="middle"> Linux | tar.gz | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.1.0-beta/alpha-workspace-0.1.0-beta-linux-x64.tar.gz) |
| <img src="https://img.icons8.com/color/16/linux--v1.png" height="16" valign="middle"> Linux | Snap | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.1.0-beta/alpha-workspace-0.1.0-beta-linux-x64.snap) |
| <img src="https://img.icons8.com/color/16/windows-10.png" height="16" valign="middle"> Windows | Portable ZIP | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.1.0-beta/alpha-workspace-0.1.0-beta-win-x64.zip) |

---

## Installation

### Linux

**AppImage** (recommended)
```bash
chmod +x alpha-workspace-0.1.0-beta-linux-x64.AppImage
./alpha-workspace-0.1.0-beta-linux-x64.AppImage
```

**tar.gz** (for manual install)
```bash
tar -xzf alpha-workspace-0.1.0-beta-linux-x64.tar.gz
cd alpha-workspace-0.1.0-beta-linux-x64
./alpha-workspace
```

**Snap**
```bash
sudo snap install alpha-workspace_0.1.0-beta_amd64.snap --dangerous
```

### Windows

Extract the ZIP and run `Alpha Workspace.exe`.

> **SmartScreen warning:** Windows may show "Microsoft Defender SmartScreen prevented an unrecognized app from starting" because the executable is not code-signed. Click **"More info"** then **"Run anyway"** to proceed. This is standard for unsigned Electron apps.

---

## Features

- **Workspace management** — Create, rename, and switch between isolated workspaces. Each workspace maintains its own terminal sessions, layout, and working directory.
- **Split-pane terminals** — Drag terminal tabs onto pane edges to split horizontally or vertically. Resize panes by dragging the accent-colored gutters.
- **Tab-based navigation** — Reorder tabs via drag-and-drop, inline rename on double-click, close on hover.
- **Persistent sessions** — Terminals survive tab switches, layout changes, and workspace transitions without losing state.
- **Theming** — Five handcrafted themes (Neon Noir, Dracula, Light, Oceanic, Monokai, Cyberpunk) with glass-morphism and smooth animations.
- **Custom frameless window** — Native-feeling title bar with macOS traffic-light controls.
- **Keyboard shortcuts** — Full set of keyboard-driven operations for power users.
- **Confirmation dialogs** — Prevents accidental workspace deletions with two-step confirmation.
- **Toast notifications** — Non-intrusive feedback for all operations.
- **Loading states** — Skeleton spinner during initialization and workspace loading.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Building for Distribution](#building-for-distribution)
- [Architecture](#architecture)
- [Usage](#usage)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Themes](#themes)
- [Contributing](#contributing)
- [License](#license)

---

## Getting Started

### Prerequisites

| Dependency | Version |
|------------|---------|
| [Node.js](https://nodejs.org/) | >= 18 |
| npm | (included with Node.js) |

### Quick Start

```bash
# Clone the repository
git clone https://github.com/MohitMetro/Alpha-Workspace.git
cd Alpha-Workspace

# Install dependencies
npm install

# Launch the development server
npm run dev
```

The dev server starts the Electron app with hot-reload enabled for the renderer process.

### Project Structure

```
Alpha-Workspace/
├── src/
│   ├── main/            # Electron main process (IPC, terminal, window)
│   ├── preload/         # Context bridge for secure renderer IPC
│   └── renderer/        # React UI (components, store, styles)
├── resources/           # App icons and static assets
├── release/             # Packaged builds output
├── electron.vite.config.ts
└── package.json
```

---

## Building for Distribution

```bash
# Compile all processes
npm run build

# Package for target platforms
npx electron-builder --linux   # AppImage + snap
npx electron-builder --win     # Portable ZIP
npx electron-builder --mac     # DMG
```

Builds are written to the `release/` directory.

---

## Architecture

| Layer | Technology | Role |
|-------|-----------|------|
| **Runtime** | Electron 33 | Desktop window management, IPC bridge, native OS integration |
| **UI** | React 18 + TypeScript | Component-driven interface with full type safety |
| **Terminal** | xterm.js + node-pty | Full 256-color terminal emulation with PTY backend |
| **State** | Zustand | Lightweight, hook-driven global state management |
| **Build** | electron-vite + Vite | Fast bundling for all three Electron processes |

### Process Model

```
┌─────────────────────────────────────────────────────┐
│                  Main Process                       │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────┐ │
│  │ Terminal │  │   IPC    │  │ Workspace Manager │ │
│  │  (PTY)   │  │ Handler  │  │   (JSON Store)    │ │
│  └──────────┘  └──────────┘  └───────────────────┘ │
└──────────────────────┬──────────────────────────────┘
                       │ contextBridge (preload)
┌──────────────────────┴──────────────────────────────┐
│                 Renderer Process                    │
│  ┌──────────┐  ┌──────────┐  ┌───────────────────┐ │
│  │   React  │  │  Zustand │  │   xterm.js        │ │
│  │  App     │  │  Store   │  │   Terminals       │ │
│  └──────────┘  └──────────┘  └───────────────────┘ │
└─────────────────────────────────────────────────────┘
```

---

## Usage

### Workspaces

| Action | Method |
|--------|--------|
| Create | Click **+ New Workspace** in the sidebar or press `Ctrl+N` |
| Switch | Click a workspace in the sidebar |
| Rename | Double-click a workspace name |
| Delete | Hover a workspace and click the **×** button |
| Toggle sidebar | Press `Ctrl+\` |

### Terminals

| Action | Method |
|--------|--------|
| Open | Press `` Ctrl+` `` or click the **+** tab button |
| Rename | Double-click the tab name |
| Reorder | Drag and drop tabs |
| Close | Press `Ctrl+W` or click the **×** on hover |
| Split pane | Drag a tab onto a pane edge (left/right/top/bottom) |
| Resize pane | Drag the gutter between panes |

### Terminal Interactions

- **Right-click** for context menu with Copy, Paste, and Select All
- Standard terminal keyboard shortcuts work as expected

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + N` | New workspace |
| `` Ctrl + ` `` | New terminal |
| `Ctrl + W` | Close last terminal |
| `Ctrl + \` | Toggle sidebar |

---

## Themes

Alpha Workspace ships with six handcrafted themes:

| Theme | Description | Accent |
|-------|-------------|--------|
| **Neon Noir** (default) | Dark violet-cyan gradient | `#7c3aed` → `#06b6d4` |
| **Dracula** | Classic Dracula purple-pink | `#bd93f9` → `#ff79c6` |
| **Light** | Clean light theme | `#6d28d9` → `#0284c7` |
| **Oceanic** | Ocean-inspired blue-teal | `#5fb3b3` → `#6699cc` |
| **Monokai** | Monokai green-orange | `#a6e22e` → `#fd971f` |
| **Cyberpunk** | Neon pink-cyan on deep black | `#ff0055` → `#00ffcc` |

---

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository and create a feature branch from `main`.
2. Make your changes, ensuring TypeScript type-check passes (`npm run typecheck`).
3. Test your changes by running the app in development mode (`npm run dev`).
4. Submit a pull request with a clear description of the changes.

### Development Notes

- The main process entry point is `src/main/index.ts`.
- IPC handlers are registered in `src/main/index.ts` via `ipcMain.handle`.
- The React app lives in `src/renderer/src/`.
- State management uses Zustand in `src/renderer/src/store/workspaceStore.ts`.

---

## License

[MIT](LICENSE) — see [LICENSE](LICENSE) for details.
