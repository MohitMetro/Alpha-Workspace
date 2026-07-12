# Alpha Workspace

A modern terminal workspace manager built with Electron, React, and TypeScript. Manage multiple workspaces with split-pane terminals, drag-to-split layout, and persistent sessions — all in a native-feeling desktop application.

![Alpha Workspace](preview.png)

## Features

- **Workspace management** — Create, rename, and switch between multiple isolated workspaces with ease
- **Split-pane terminals** — Drag terminal tabs to split panes horizontally or vertically; resize panes by dragging gutters
- **Tab-based navigation** — Reorder tabs via drag-and-drop, inline rename with double-click, close on hover
- **macOS-style title bar** — Custom frameless window with traffic light controls (close, minimize, maximize)
- **Keyboard shortcuts** — `Ctrl+N` new workspace, `` Ctrl+` `` new terminal, `Ctrl+W` close tab, `Ctrl+\` toggle sidebar
- **Persistent sessions** — Terminals survive tab switches, layout changes, and workspace transitions
- **Confirmation dialogs** — Prevents accidental workspace deletions
- **Toast notifications** — Non-intrusive feedback on workspace creation and deletion
- **Loading states** — Visual spinner overlay during initialization
- **Error handling** — Graceful error feedback with user-friendly messages
- **Theme** — One Dark Pro Darker color scheme with glass-morphism UI and smooth animations

## Getting Started

### Installation

```bash
npm install -g alpha-workspace
```

Or run directly without installation:

```bash
npx alpha-workspace
```

### Development

```bash
# Clone the repository
git clone https://github.com/MohitMetro/Alpha-Workspace.git
cd Alpha-Workspace

# Install dependencies
npm install

# Start development server with hot reload
npm run dev

# Type-check the codebase
npm run typecheck

# Build for production
npm run build
```

## Architecture

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Shell** | Electron | Desktop runtime with frameless window and IPC |
| **UI** | React + TypeScript | Component-driven interface with type safety |
| **Terminal** | xterm.js + node-pty | Full 256-color terminal emulation with PTY backend |
| **State** | Zustand | Lightweight global state management |
| **Build** | electron-vite / Vite | Fast bundling for main, preload, and renderer processes |

## Usage

- **Workspaces** — Create via the sidebar or `Ctrl+N`. Switch, rename (double-click), or delete (hover + ×).
- **Terminals** — Open via `` Ctrl+` `` or the **+** tab button. Rename with double-click, reorder by dragging, close with `Ctrl+W`.
- **Split panes** — Drag a tab onto another pane's edge to split. Drag gutters to resize. Use the toolbar to expand to fullscreen.
- **Terminal interactions** — Right-click for Copy, Paste, and Select All options.

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + N` | Create a new workspace |
| `` Ctrl + ` `` | Open a new terminal in the active workspace |
| `Ctrl + W` | Close the last terminal tab |
| `Ctrl + \` | Toggle the sidebar |

## License

[MIT](LICENSE)
