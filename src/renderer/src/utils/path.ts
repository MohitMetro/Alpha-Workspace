const isWindows = window.electronAPI ? window.electronAPI.isWindows : false
const sep = window.electronAPI ? window.electronAPI.pathSeparator : '/'

export const pathUtils = {
  sep,
  
  normalize(p: string): string {
    if (!p) return ''
    if (isWindows) {
      // Replace forward slashes with backslashes
      let cleaned = p.replace(/\//g, '\\')
      // Collapse multiple backslashes unless it's a UNC prefix
      if (cleaned.startsWith('\\\\')) {
        return '\\\\' + cleaned.slice(2).replace(/\\+/g, '\\')
      }
      return cleaned.replace(/\\+/g, '\\')
    } else {
      // Collapse multiple forward slashes
      return p.replace(/\/+/g, '/')
    }
  },

  basename(p: string): string {
    const clean = this.normalize(p).replace(/[/\\]+$/, '')
    if (isWindows) {
      // If it's a drive root like C:\ or C:
      if (/^[a-zA-Z]:$/.test(clean)) {
        return clean
      }
    }
    const idx = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'))
    if (idx === -1) {
      return clean
    }
    return clean.slice(idx + 1)
  },

  getAncestry(p: string): string[] {
    const clean = this.normalize(p).replace(/[/\\]+$/, '')
    if (!clean) return []

    if (isWindows) {
      // Drive matching (e.g. C:\Users\Name)
      const driveMatch = clean.match(/^([a-zA-Z]:)(.*)$/)
      if (driveMatch) {
        const drive = driveMatch[1] + '\\'
        const rest = driveMatch[2]
        const parts = rest.split('\\').filter(Boolean)
        const acc: string[] = [drive]
        let cur = driveMatch[1]
        for (const part of parts) {
          cur += '\\' + part
          acc.push(cur)
        }
        return acc
      }

      // UNC path or other Windows path
      const parts = clean.split('\\').filter(Boolean)
      const acc: string[] = []
      let cur = ''
      for (const part of parts) {
        cur += (cur ? '\\' : '') + part
        acc.push(cur)
      }
      return acc
    } else {
      // POSIX
      if (clean === '' || clean === '/') return ['/']
      const parts = clean.split('/').filter(Boolean)
      const acc: string[] = ['/']
      let cur = ''
      for (const part of parts) {
        cur += '/' + part
        acc.push(cur)
      }
      return acc
    }
  },

  isRoot(p: string): boolean {
    if (isWindows) {
      return /^[a-zA-Z]:[/\\]?$/.test(p)
    }
    return p === '/'
  },

  join(parent: string, child: string): string {
    const cleanParent = parent.replace(/[/\\]+$/, '')
    const cleanChild = child.replace(/^[/\\]+/, '')
    if (isWindows) {
      if (/^[a-zA-Z]:$/.test(cleanParent)) {
        return cleanParent + '\\' + cleanChild
      }
      return cleanParent + '\\' + cleanChild
    } else {
      if (cleanParent === '') return '/' + cleanChild
      return cleanParent + '/' + cleanChild
    }
  }
}
