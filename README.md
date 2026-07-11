# Alpha Workspace

A modern terminal workspace manager built with Electron, React, and TypeScript. Features split panes, drag-to-split, resizable terminals, and persistent sessions across tab switches.

## Features

- **Workspace management** — Create and manage multiple workspaces
- **Multiple terminals** — Open as many terminals as you need within each workspace
- **Split panes** — Drag terminals to split panes horizontally or vertically
- **Resizable panes** — Drag split gutters to resize terminal panes
- **Tab-based navigation** — Manage terminals via an intuitive tab bar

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

# Build for production
npm run build
```

## Tech Stack

- **Electron** — Desktop shell
- **React** — UI framework
- **TypeScript** — Type safety
- **Vite** — Build tool
- **xterm.js** — Terminal emulation
- **node-pty** — Pseudoterminal backend
- **Zustand** — State management

## License

MIT
