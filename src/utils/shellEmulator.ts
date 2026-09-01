// Simple pseudo-shell for browser demo.
// Writes ANSI colored output to xterm instance.
// Not a real PTY but gives authentic experience and is testable without Electron node-pty.

export type ShellCommandHandler = (args: string[], ctx: ShellContext) => string | void | Promise<string|void>

export interface ShellContext {
  cwd: string
  setCwd: (p: string) => void
  term: { write: (s: string) => void; writeln: (s: string) => void }
  env: Record<string,string>
  history: string[]
}

const FS_MOCK: Record<string, string[]> = {
  '/projects/my-react-app': ['src', 'public', 'package.json', 'vite.config.ts', 'README.md', 'node_modules'],
  '/projects/backend-api': ['src', 'Dockerfile', 'docker-compose.yml', '.env', 'package.json'],
  '/projects/ai-experiments': ['notebooks', 'models', 'requirements.txt', 'main.py'],
  '/home/user/projects/my-app': ['src', 'Cargo.toml', 'README.md'],
}

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
}

export function pseudoPrompt(cwd: string, branch = 'main') {
  const short = cwd.replace(/^.*\/(projects|home).*?\//, '~/')
  return `${ANSI.cyan}${short}${ANSI.reset} ${ANSI.gray}(${branch} ${ANSI.green}●${ANSI.gray})${ANSI.reset} ${ANSI.green}❯${ANSI.reset} `
}

export async function executeCommand(input: string, ctx: ShellContext) {
  const trimmed = input.trim()
  if (!trimmed) return
  ctx.history.push(trimmed)
  const [cmd, ...args] = trimmed.split(/\s+/)
  const write = ctx.term.writeln.bind(ctx.term)

  // small delay for realism
  const delay = (ms:number)=> new Promise(r=>setTimeout(r, ms))

  switch (cmd) {
    case 'help': {
      write(`${ANSI.bold}Available commands:${ANSI.reset}`)
      write(`  help, clear, ls, pwd, cd, cat, echo, git, npm, docker, python, node, code, open, history`)
      break
    }
    case 'clear':
      // clear is handled by terminal .clear()
      break
    case 'ls':
    case 'dir': {
      const items = FS_MOCK[ctx.cwd] ?? ['src', 'README.md', 'package.json']
      const colored = items.map(i => i.includes('.') ? `${ANSI.blue}${i}${ANSI.reset}` : `${ANSI.cyan}${i}${ANSI.reset}`).join('  ')
      write(colored)
      break
    }
    case 'pwd':
      write(ctx.cwd)
      break
    case 'cd': {
      if (!args[0] || args[0] === '~') ctx.setCwd('/projects/my-react-app')
      else if (args[0] === '..') ctx.setCwd(ctx.cwd.split('/').slice(0,-1).join('/') || '/')
      else {
        const next = args[0].startsWith('/') ? args[0] : `${ctx.cwd}/${args[0]}`
        ctx.setCwd(next)
      }
      break
    }
    case 'cat': {
      if (!args[0]) write(`cat: missing operand`)
      else if (args[0].includes('package.json')) {
        write(`{`)
        write(`  "name": "${ctx.cwd.split('/').pop()}",`)
        write(`  "version": "1.0.0",`)
        write(`  "type": "module"`)
        write(`}`)
      } else if (args[0].includes('README')) {
        write(`${ANSI.bold}# ${ctx.cwd.split('/').pop()}${ANSI.reset}`)
        write(`A modern workspace managed by Terminal Workspace.`)
      } else write(`cat: ${args[0]}: No such file`)
      break
    }
    case 'echo': {
      // support ANSI echo e.g. echo -e
      write(args.join(' '))
      break
    }
    case 'git': {
      if (args[0]==='status') {
        write(`${ANSI.bold}On branch main${ANSI.reset}`)
        write(`Your branch is up to date with 'origin/main'.`)
        write(``)
        write(`${ANSI.green}nothing to commit, working tree clean${ANSI.reset}`)
      } else if (args[0]==='log' || args[0]==='log --oneline') {
        write(`${ANSI.yellow}a1b2c3d${ANSI.reset} feat: add terminal workspace layout`)
        write(`${ANSI.yellow}e4f5g6h${ANSI.reset} fix: improve splitter drag`)
        write(`${ANSI.yellow}i7j8k9l${ANSI.reset} chore: update xterm`)
      } else if (args[0]==='branch') {
        write(`${ANSI.green}* main${ANSI.reset}`)
        write(`  develop`)
        write(`  feature/terminal-docking`)
      } else {
        write(`git ${args.join(' ')} — ${ANSI.dim}mock executed${ANSI.reset}`)
      }
      break
    }
    case 'npm': {
      if (args[0]==='run' && args[1]==='dev') {
        write(`${ANSI.cyan}> my-app@1.0.0 dev${ANSI.reset}`)
        write(`${ANSI.cyan}> vite${ANSI.reset}`)
        await delay(200)
        write(``)
        write(`  ${ANSI.green}VITE v5.4.2  ready in 340 ms${ANSI.reset}`)
        write(``)
        write(`  ${ANSI.bold}➜  Local:${ANSI.reset}   http://localhost:5173/`)
        write(`  ${ANSI.bold}➜  Network:${ANSI.reset} use --host to expose`)
        await delay(400)
        write(`${ANSI.dim}watching for file changes...${ANSI.reset}`)
      } else if (args[0]==='install') {
        write(`added 124 packages, and audited 125 packages in 2s`)
        write(`${ANSI.green}found 0 vulnerabilities${ANSI.reset}`)
      } else {
        write(`npm ${args.join(' ')}`)
        await delay(300)
        write(`${ANSI.dim}Done in 0.8s${ANSI.reset}`)
      }
      break
    }
    case 'docker': {
      if (args[0]==='compose' && args[1]==='up') {
        write(`${ANSI.cyan}[+] Running 2/2${ANSI.reset}`)
        write(` ✔ Container backend-api  Started`)
        write(` ✔ Container postgres     Started`)
        await delay(300)
        write(`${ANSI.dim}Attaching to backend-api, postgres${ANSI.reset}`)
      } else write(`docker ${args.join(' ')}`)
      break
    }
    case 'python':
    case 'python3': {
      write(`Python 3.11.6`)
      if (args[0]) write(`${ANSI.dim}Running ${args[0]}...${ANSI.reset}`)
      break
    }
    case 'node': {
      if (args[0]==='--version' || args[0]==='-v') write(`v22.12.0`)
      else write(`Welcome to Node.js v22.12.0.`)
      break
    }
    case 'code':
      write(`${ANSI.dim}Opening ${args[0]||'.'} in editor...${ANSI.reset}`)
      break
    case 'open':
      write(`${ANSI.dim}Opening ${args[0]||ctx.cwd}${ANSI.reset}`)
      break
    case 'history': {
      ctx.history.forEach((h,i)=> write(`${String(i+1).padStart(3,' ')}  ${h}`))
      break
    }
    default: {
      // try to simulate generic command
      if (trimmed.startsWith('./') || trimmed.includes(' --')) {
        write(`${ANSI.dim}executed: ${trimmed}${ANSI.reset}`)
        await delay(200)
        write(`${ANSI.green}✔ done${ANSI.reset}`)
      } else {
        write(`${ANSI.red}${cmd}: command not found${ANSI.reset} — type ${ANSI.cyan}help${ANSI.reset} for available commands`)
      }
    }
  }
}
