import { execSync } from 'child_process'
import * as pty from 'node-pty'
import * as os from 'os'
import { EventEmitter } from 'events'

function resolveShell(): { shell: string; args: string[] } {
  if (os.platform() !== 'win32') {
    return { shell: process.env.SHELL || '/bin/bash', args: ['--login'] }
  }

  if (process.env.PWSH) return { shell: process.env.PWSH, args: ['-NoLogo'] }
  if (process.env.POWERSHELL) return { shell: process.env.POWERSHELL, args: ['-NoLogo'] }

  try {
    execSync('where pwsh.exe', { stdio: 'ignore' })
    return { shell: 'pwsh.exe', args: ['-NoLogo'] }
  } catch {
    return { shell: 'powershell.exe', args: ['-NoLogo'] }
  }
}

const { shell, args: shellArgs } = resolveShell()

const SAFE_ENV_KEYS = new Set([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'LANG',
  'TERM',
  'TMPDIR',
  'PWD',
  'DISPLAY',
  'TERM_PROGRAM'
])

function buildSafeEnv(cwd?: string): Record<string, string> {
  const env: Record<string, string> = {}
  for (const key of Object.keys(process.env)) {
    if (SAFE_ENV_KEYS.has(key) || key.startsWith('LC_') || key.startsWith('XDG_')) {
      const value = process.env[key]
      if (value !== undefined) env[key] = value
    }
  }
  env.TERM = 'xterm-256color'
  env.TERM_PROGRAM = 'Alpha-Workspace'
  if (cwd) env.PWD = cwd
  return env
}

interface TerminalSession {
  id: string
  process: pty.IPty
  emitter: EventEmitter
  ipcReady?: boolean
}

const sessions = new Map<string, TerminalSession>()

export function createTerminal(id: string, cwd?: string, shellOverride?: string, argsOverride?: string[]): TerminalSession {
  const existing = sessions.get(id)
  if (existing) return existing

  const emitter = new EventEmitter()
  const proc = pty.spawn(shellOverride || shell, argsOverride || shellArgs, {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: cwd || os.homedir(),
    env: buildSafeEnv(cwd || os.homedir()) as Record<string, string>
  })

  proc.onData((data) => {
    emitter.emit('data', data)
  })

  proc.onExit(({ exitCode, signal }) => {
    emitter.emit('exit', { exitCode, signal })
    sessions.delete(id)
  })

  const session: TerminalSession = { id, process: proc, emitter }
  sessions.set(id, session)
  return session
}

export function writeToTerminal(id: string, data: string): void {
  const session = sessions.get(id)
  if (session) {
    session.process.write(data)
  }
}

export function resizeTerminal(id: string, cols: number, rows: number): void {
  const session = sessions.get(id)
  if (!session) return
  const safeCols = Math.max(1, Math.floor(cols))
  const safeRows = Math.max(1, Math.floor(rows))
  try {
    session.process.resize(safeCols, safeRows)
  } catch {
    // ignore resize errors on a process that is shutting down
  }
}

export function killTerminal(id: string): void {
  const session = sessions.get(id)
  if (session) {
    session.process.kill()
    sessions.delete(id)
  }
}

export function listTerminals(): string[] {
  return Array.from(sessions.keys())
}
