import { execSync } from 'child_process'
import * as pty from 'node-pty'
import * as os from 'os'
import { EventEmitter } from 'events'
import { homedir } from 'os'

const IS_WINDOWS = os.platform() === 'win32'

function resolveShell(): { shell: string; args: string[] } {
  if (!IS_WINDOWS) {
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

// Determine whether a given shell command can actually be launched on this
// platform. On Windows we accept executables (anything resolvable via PATH or
// an absolute/relative path that exists). POSIX-style paths like "/bin/bash"
// are invalid on Windows and must not be passed to node-pty, otherwise the
// native CreateProcess fails with "File not found".
function shellIsLaunchable(candidate: string): boolean {
  if (!candidate) return false
  if (IS_WINDOWS) {
    // Absolute path with a drive letter, or a path that exists on disk.
    if (/^[a-zA-Z]:[\\/]/.test(candidate) || candidate.startsWith('\\\\')) {
      try {
        return require('fs').existsSync(candidate)
      } catch {
        return false
      }
    }
    // Otherwise it must resolve via PATH (e.g. pwsh.exe, powershell.exe, cmd).
    try {
      execSync(`where "${candidate}"`, { stdio: 'ignore', timeout: 3000 })
      return true
    } catch {
      // Fall back to a direct existence check in case `where` is unavailable.
      try {
        require('fs').accessSync(candidate)
        return true
      } catch {
        return false
      }
    }
  }
  // POSIX: accept if it is an existing file or a plain command name resolvable
  // on PATH. We guard against interpolating untrusted input into a shell
  // command — only bare names (no path separators or shell metacharacters) are
  // passed to `command -v`, so a malicious profile can never inject a command.
  try {
    if (require('fs').existsSync(candidate)) return true
  } catch {
    // ignore
  }
  if (/[/"'\\$`;&|<>()*?\s]/.test(candidate)) return false
  try {
    execSync(`command -v "${candidate}"`, { stdio: 'ignore', timeout: 3000 })
    return true
  } catch {
    return false
  }
}

// Resolve the shell + args to actually spawn. A profile override is only used
// when it can be launched on the current platform; otherwise we fall back to
// the platform-detected shell so a stale "/bin/bash" profile on Windows (or a
// leftover empty command) does not break terminal startup.
function resolveEffectiveShell(
  shellOverride?: string,
  argsOverride?: string[]
): { shell: string; args: string[] } {
  const hasOverride = typeof shellOverride === 'string' && shellOverride.trim().length > 0
  if (hasOverride && shellIsLaunchable(shellOverride!.trim())) {
    const args =
      Array.isArray(argsOverride) && argsOverride.length > 0 ? argsOverride : shellArgs
    return { shell: shellOverride!.trim(), args }
  }
  return { shell, args: shellArgs }
}

// Keys we never want to inherit into the child terminal environment.
const BLOCKED_ENV_KEYS = new Set([
  'ELECTRON_RUN_AS_NODE',
  'ELECTRON_NO_ATTACH_CONSOLE',
  'NODE_OPTIONS',
  'NODE_CHANNEL_FD',
  'VSCODE_PID',
  'VSCODE_CWD',
  'ATOM_SHELL_INTERNAL_RUN_AS_NODE'
])

// On Windows the spawned shell (powershell/pwsh/cmd) needs the real system
// environment (SystemRoot, USERPROFILE, COMSPEC, APPDATA, PATHEXT, ...).
// Stripping these makes the shell exit immediately, which is why terminals
// "break on start" under Windows. We therefore pass through the full env and
// only normalize a few values. On POSIX a minimal, clean env is preferred.
function buildEnvironment(cwd?: string): Record<string, string> {
  const env: Record<string, string> = {}

  if (IS_WINDOWS) {
    for (const key of Object.keys(process.env)) {
      if (BLOCKED_ENV_KEYS.has(key)) continue
      const value = process.env[key]
      if (value !== undefined) env[key] = value
    }
  } else {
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
      'TERM_PROGRAM',
      // Auth/agent/session buses so ssh-agent, gpg, keychain and desktop
      // integrations keep working inside the terminal.
      'SSH_AUTH_SOCK',
      'SSH_AGENT_PID',
      'GPG_AGENT_INFO',
      'DBUS_SESSION_BUS_ADDRESS',
      'XDG_RUNTIME_DIR'
    ])
    for (const key of Object.keys(process.env)) {
      if (BLOCKED_ENV_KEYS.has(key)) continue
      if (SAFE_ENV_KEYS.has(key) || key.startsWith('LC_') || key.startsWith('XDG_')) {
        const value = process.env[key]
        if (value !== undefined) env[key] = value
      }
    }
  }

  env.TERM = 'xterm-256color'
  env.TERM_PROGRAM = 'Alpha-Workspace'
  if (cwd) env.PWD = cwd

  // Ensure a usable PATH on Windows regardless of how the parent process
  // capitalized the variable (Path vs PATH).
  if (IS_WINDOWS) {
    const pathValue =
      process.env.Path ??
      process.env.PATH ??
      process.env.path ??
      `${process.env.SystemRoot}\\System32;${process.env.SystemRoot}`
    if (pathValue) env.Path = pathValue
    // Drop any stale uppercase PATH so we don't send a confusing duplicate.
    delete env.PATH
    delete env.path
  }

  return env
}

interface TerminalSession {
  id: string
  process: pty.IPty
  emitter: EventEmitter
  ipcReady?: boolean
}

const sessions = new Map<string, TerminalSession>()

function resolveCwd(cwd?: string): string {
  if (cwd && typeof cwd === 'string' && cwd.length > 0) {
    try {
      if (require('fs').existsSync(cwd)) return cwd
    } catch {
      // fall through to default
    }
  }
  return homedir()
}

export function createTerminal(id: string, cwd?: string, shellOverride?: string, argsOverride?: string[]): TerminalSession {
  const existing = sessions.get(id)
  if (existing) return existing

  const emitter = new EventEmitter()
  const workingDir = resolveCwd(cwd)

  // Resolve the effective shell. An empty or platform-invalid override (e.g. an
  // empty profile command, or the POSIX default "/bin/bash" stored on a Windows
  // machine) must fall back to the platform-detected shell, otherwise node-pty
  // receives an invalid path and reports "File not found".
  const { shell: effectiveShell, args: effectiveArgs } = resolveEffectiveShell(
    shellOverride,
    argsOverride
  )

  const termEnv = buildEnvironment(workingDir)

  let proc: pty.IPty
  try {
    proc = pty.spawn(effectiveShell, effectiveArgs, {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: workingDir,
      env: termEnv as Record<string, string>
    })
  } catch (err) {
    // Surface the failure to the renderer with diagnostics so we can
    // pinpoint exactly what went wrong.
    console.error('[Terminal] Failed to spawn shell', err)
    const details = [
      `Shell: ${effectiveShell}`,
      `Args: ${JSON.stringify(effectiveArgs)}`,
      `Cwd: ${workingDir}`,
      `Path: ${termEnv.Path || termEnv.PATH || '(missing)'}`,
      `SystemRoot: ${termEnv.SystemRoot || termEnv.SYSTEMROOT || '(missing)'}`,
      `Error: ${err instanceof Error ? err.message : String(err)}`
    ].join(' | ')
    console.error('[Terminal] Diagnostics:', details)
    setImmediate(() => emitter.emit('error', details))
    // Don't leave a zombie session in the map — a failed spawn has no process
    // to kill and would leak the emitter if the renderer never calls kill.
    return { id, process: undefined as unknown as pty.IPty, emitter }
  }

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
  if (session && session.process) {
    try {
      session.process.write(data)
    } catch {
      // process may already be gone
    }
  }
}

export function resizeTerminal(id: string, cols: number, rows: number): void {
  const session = sessions.get(id)
  if (!session || !session.process) return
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
    if (session.process) {
      try {
        session.process.kill()
      } catch {
        // already gone
      }
    }
    sessions.delete(id)
  }
}

export function listTerminals(): string[] {
  return Array.from(sessions.keys())
}
