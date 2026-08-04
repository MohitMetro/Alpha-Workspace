# Alpha Workspace

A modern, high-performance terminal workspace manager. Built with Electron, React, and TypeScript — Alpha Workspace delivers a native desktop experience for managing multiple isolated workspaces with split-pane terminals, persistent sessions, and a polished glass-morphism UI.

<p align="center">
  <img src="preview.png" alt="Alpha Workspace screenshot" width="800">
</p>

<p align="center">
  <a href="https://github.com/MohitMetro/Alpha-Workspace/releases/tag/v0.2.0-beta"><img src="https://img.shields.io/badge/release-v0.2.0--beta-7c3aed?style=flat-square" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-06b6d4?style=flat-square" alt="License"></a>
  <a href="#"><img src="https://img.shields.io/badge/electron-33-9f7bea?style=flat-square&logo=electron" alt="Electron"></a>
  <a href="#"><img src="https://img.shields.io/badge/typescript-5.6-3178c6?style=flat-square&logo=typescript" alt="TypeScript"></a>
  <a href="#"><img src="https://img.shields.io/badge/react-18-61dafb?style=flat-square&logo=react" alt="React"></a>
</p>

---

## Download

| Platform | Format | Link |
|----------|--------|------|
| <img src="https://img.icons8.com/color/16/linux--v1.png" height="16" valign="middle"> Linux | tar.gz | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.2.0-beta/alpha-workspace-0.2.0-beta-linux-x64.tar.gz) |
| <img src="https://img.icons8.com/color/16/windows-10.png" height="16" valign="middle"> Windows | Portable ZIP | [Download](https://github.com/MohitMetro/Alpha-Workspace/releases/download/v0.2.0-beta/alpha-workspace-0.2.0-beta-win-x64.zip) |

---

## Installation

### Linux

```bash
tar -xzf alpha-workspace-0.2.0-beta-linux-x64.tar.gz
cd alpha-workspace-0.2.0-beta-linux-x64
./alpha-workspace
```

### Windows

Extract the ZIP and run `Alpha Workspace.exe`.

> **SmartScreen warning:** Windows may show "Microsoft Defender SmartScreen prevented an unrecognized app from starting" because the executable is not code-signed. Click **"More info"** then **"Run anyway"** to proceed. This is standard for unsigned Electron apps.

---

## Features

- **Workspace management** — Create, rename, and switch between isolated workspaces. Each workspace maintains its own terminal sessions, layout, and working directory.
- **Resizable sidebar** — Drag the sidebar handle (accent-highlighted on hover) to adjust its width dynamically with automatically saved layouts.
- **Split-pane terminals** — Drag terminal tabs onto pane edges to split horizontally or vertically. Resize panes by dragging the accent-colored gutters.
- **Tab-based navigation** — Reorder tabs via drag-and-drop, inline rename on double-click, close on hover.
- **Persistent sessions** — Terminals survive tab switches, layout changes, and workspace transitions without losing state.
- **Settings dialog** — Centered, draggable preferences panel for theme, window opacity (frosted glass blur), terminal font size, cursor style, and custom shell profiles.
- **Window transparency** — Dynamic opacity slider with frosted glass-morphism blur for a translucent desktop experience.
- **17 handcrafted themes** — Chrono Obsidian, Neon Noir, One Dark Pro, GitHub Dark/Light, Dracula, Oceanic, Monokai, Cyberpunk, Nord, SynthWave '84, Light, Catppuccin, Tokyo Night, Ayu Mirage, Everforest, and Rosé Pine, with a custom glass-morphism theme picker.
- **Custom frameless window** — Native-feeling title bar with macOS-style traffic-light controls.
- **Cross-platform shortcuts** — Keyboard hints that automatically adapt to your OS (macOS symbols vs. Windows/Linux `Ctrl` modifiers).
- **Confirmation dialogs** — Two-step confirmation prevents accidental workspace deletions.
- **Toast notifications** — Non-intrusive feedback for all operations.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Building for Distribution](#building-for-distribution)
- [Architecture](#architecture)
- [Usage](#usage)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Themes](#themes)
- [Settings](#settings)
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
| Create | Click **+ New Workspace** in the sidebar or press `Ctrl+N` (`⌘N` on macOS) |
| Switch | Click a workspace in the sidebar |
| Rename | Double-click a workspace name |
| Delete | Hover a workspace and click the **×** button |
| Resize sidebar | Drag the right edge of the sidebar |
| Toggle sidebar | Press `Ctrl+\` (`⌃\` on macOS) |

### Terminals

| Action | Method |
|--------|--------|
| Open | Press `` Ctrl+` `` (`` ⌘+` `` on macOS) or click **Open Terminal** / the **+** tab button |
| Rename | Double-click the tab name |
| Reorder | Drag and drop tabs |
| Close | Press `Ctrl+W` (`⌘W` on macOS) or click the **×** on hover |
| Split pane | Drag a tab onto a pane edge (left/right/top/bottom) |
| Resize pane | Drag the gutter between panes |

### Terminal Interactions

- **Right-click** for a context menu with Copy, Paste, and Select All
- Standard terminal keyboard shortcuts work as expected

---

## Keyboard Shortcuts

| Shortcut (Win/Linux) | Shortcut (macOS) | Action |
|----------------------|------------------|--------|
| `Ctrl + N`           | `⌘ + N`          | New workspace |
| `` Ctrl + ` ``       | `` ⌘ + ` ``      | New terminal |
| `Ctrl + W`           | `⌘ + W`          | Close last terminal tab |
| `Ctrl + \`           | `⌃ + \`          | Toggle sidebar |

---

## Themes

Alpha Workspace ships with **17 handcrafted themes**, switchable from the Settings dialog:

| Theme | Description | Accent |
|-------|-------------|--------|
| **Chrono Obsidian** | Deep obsidian with green glow | `#00f076` |
| **Neon Noir** (default) | Dark violet base | `#7c3aed` |
| **One Dark Pro** | Classic One Dark | `#61afef` |
| **GitHub Dark** | GitHub dark dim | `#58a6ff` |
| **GitHub Light** | GitHub light | `#0969da` |
| **Dracula** | Classic Dracula purple-pink | `#bd93f9` |
| **Oceanic** | Ocean-inspired blue-teal | `#5fb3b3` |
| **Monokai** | Monokai green-orange | `#a6e22e` |
| **Cyberpunk** | Neon pink-cyan on deep black | `#ff0055` |
| **Nord** | Arctic Nord palette | `#88c0d0` |
| **SynthWave '84** | Retro neon sunset | `#f92b83` |
| **Light** | Clean light theme | `#6d28d9` |
| **Catppuccin** | Warm pastel on dark brown | `#cba6f7` |
| **Tokyo Night** | Deep blue-black | `#7aa2f7` |
| **Ayu Mirage** | Warm soft dark | `#ffcc66` |
| **Everforest** | Green-tinted nature dark | `#a7c080` |
| **Rosé Pine** | Soft pine pastel | `#eb6f92` |

---

## Settings

Open the settings panel from the sidebar gear icon. The dialog is centered and can be dragged by its header. Available options:

- **Application Theme** — Pick from 17 themes via the glass-morphism dropdown.
- **Window Opacity** — Adjust translucency (50%–100%) with live frosted-glass blur.
- **Terminal Font Size** — Scale terminal text from 10px to 24px.
- **Cursor Style** — Choose block, underline, or bar cursor.
- **Shell Profiles** — Define custom shell commands (absolute paths) used when spawning new terminals. The first profile is the default.

Settings persist automatically to `settings.json` in the user data directory.

---

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository and create a feature branch from `main`.
2. Make your changes, ensuring the TypeScript type-check passes (`npm run typecheck`).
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
