# Alpha Workspace

A modern terminal workspace manager built with Electron, React, and TypeScript. Manage multiple workspaces with split-pane terminals, drag-to-split layout, and persistent sessions — all in a native-feeling desktop app.

![Alpha Workspace](preview.png)

## Features

- **Workspace management** — Create, rename, and switch between multiple workspaces
- **Split-pane terminals** — Drag terminal tabs to split panes horizontally or vertically; resize panes by dragging gutters
- **Tab bar** — Reorder tabs via drag-and-drop, rename with double-click, close with hover
- **Custom title bar** — macOS-style traffic light window controls (close, minimize, maximize)
- **Keyboard shortcuts** — `Ctrl+N` new workspace, `` Ctrl+` `` new terminal, `Ctrl+W` close tab, `Ctrl+\` toggle sidebar
- **Confirmation dialogs** — Prevents accidental workspace deletion
- **Toast notifications** — Feedback on workspace creation and deletion
- **Loading state** — Overlay spinner during startup
- **Persistent sessions** — Terminals survive tab switches and layout changes
- **Customizable** — One Dark Pro Darker theme, glass UI, and smooth animations

## Installation

```bash
npm install -g alpha-workspace
```

Or run directly:

```bash
npx alpha-workspace
```

## Development

```bash
# Clone the repo
git clone https://github.com/MohitMetro/Alpha-Workspace.git
cd Alpha-Workspace

# Install dependencies
npm install

# Run in development mode
npm run dev

# Type-check
npm run typecheck

# Build for production
npm run build
```

## Tech Stack

- **Electron** — Desktop shell with frameless window and custom title bar
- **React** — UI framework
- **TypeScript** — Type safety
- **Vite** / **electron-vite** — Build tooling
- **xterm.js** — Terminal emulation with 256-color support
- **node-pty** — Pseudoterminal backend
- **Zustand** — State management
- **One Dark Pro Darker** — Color scheme

## License

MIT
