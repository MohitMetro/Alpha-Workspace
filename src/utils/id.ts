export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)

export const folderNameToWorkspace = (path: string) =>
  path.split(/[/\\]/).filter(Boolean).pop() || 'Untitled'

export const toDisplayName = (folder: string) =>
  folderNameToWorkspace(folder)
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
