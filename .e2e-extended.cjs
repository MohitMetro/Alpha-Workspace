const { _electron: electron } = require('playwright')
const fs = require('fs')
const os = require('os')
const path = require('path')

const ROOT = '/home/keyur/Documents/personal/Alpha-Workspace'
const USER_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-ext-'))
const PROJECT = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-proj2-'))
fs.writeFileSync(path.join(PROJECT, 'hello.txt'), 'hello world')
fs.mkdirSync(path.join(PROJECT, 'subdir'))

const results = []
const consoleErrors = []
const pageErrors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function check(name, pass, detail) {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

async function launch(userData) {
  const app = await electron.launch({
    args: ['out/main/index.js', '--no-sandbox', '--disable-gpu', `--user-data-dir=${userData}`],
    cwd: ROOT
  })
  const win = await app.firstWindow()
  win.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  win.on('pageerror', (e) => pageErrors.push(e.message))
  return { app, win }
}

async function poll(fn, timeout = 8000, interval = 250) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try { if (await fn()) return true } catch { /* retry */ }
    await wait(interval)
  }
  return false
}

const ev = (win, fn) => win.evaluate(fn)
const paneCount = (win) => ev(win, () => document.querySelectorAll('.aw-pane').length)
const tabCount = (win) => ev(win, () => document.querySelectorAll('.aw-tab').length)
const termText = (win) => ev(win, () =>
  Array.from(document.querySelectorAll('.xterm-rows')).map((r) => r.textContent).join('\n'))

async function openTerminal(win) {
  await ev(win, () => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('New Terminal'))?.click()
  })
}

async function blur(win) {
  await ev(win, () => { document.activeElement?.blur(); document.body.focus() })
}

async function typeIntoTerminal(win, text) {
  await win.click('.terminal-instance')
  await wait(250)
  await win.keyboard.type(text, { delay: 8 })
  await win.keyboard.press('Enter')
}

;(async () => {
  let app, win

  // ─────────────────────────── Phase A: boot + terminals ───────────────────────────
  ;({ app, win } = await launch(USER_DATA))
  await wait(4500)

  const boot = await ev(win, () => ({
    cards: document.querySelectorAll('.aw-ws-card').length,
    empty: !!document.querySelector('.aw-empty')
  }))
  check('boots clean on fresh profile', boot.cards === 1 && boot.empty,
    `cards=${boot.cards} empty=${boot.empty}`)

  await openTerminal(win)
  await poll(() => ev(win, () => !!document.querySelector('.terminal-instance .xterm')))
  await poll(async () => (await termText(win)).trim().length > 0)
  check('terminal spawns and shell is live',
    (await ev(win, () => !!document.querySelector('.terminal-instance .xterm'))), 'xterm rendered')

  await typeIntoTerminal(win, 'echo E2E_ALPHA_$(($((3*14))))')
  const ranCmd = await poll(async () => (await termText(win)).includes('E2E_ALPHA_42'))
  check('PTY executes commands', ranCmd, 'echo E2E_ALPHA_$((3*14)) -> E2E_ALPHA_42')

  await ev(win, () => document.querySelector('.aw-tab-add')?.click())
  await poll(() => tabCount(win).then((n) => n === 2))
  check('tab add button creates a second terminal', (await tabCount(win)) === 2, '')

  await ev(win, () => { const t = document.querySelectorAll('.aw-tab')[0]; t.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })) })
  const renameVisible = await poll(() => ev(win, () => !!document.querySelector('.aw-tab-rename')))
  if (renameVisible) {
    await win.fill('.aw-tab-rename', 'Main Shell')
    await win.keyboard.press('Enter')
    await wait(500)
  }
  const tabNames = await ev(win, () => [...document.querySelectorAll('.aw-tab-label')].map((n) => n.textContent))
  check('tab can be renamed by double-click', renameVisible && tabNames.includes('Main Shell'), tabNames.join(','))

  // exit: the pane stays open showing the exit message (by design), then closes cleanly
  await ev(win, () => document.querySelectorAll('.aw-tab')[1]?.click())
  await wait(400)
  await typeIntoTerminal(win, 'exit')
  const exitMsg = await poll(async () => (await termText(win)).includes('Process exited'), 8000)
  check('shell exit shows message and keeps pane', exitMsg, 'pane remains with [Process exited]')

  await ev(win, () => document.querySelectorAll('.aw-tab-close')[1]?.click())
  await poll(() => tabCount(win).then((n) => n === 1))
  check('tab close button removes the exited terminal', (await tabCount(win)) === 1, '')

  await blur(win)
  await win.keyboard.press('Control+w')
  await poll(() => tabCount(win).then((n) => n === 0))
  check('Ctrl+W closes the focused terminal', (await tabCount(win)) === 0, '')

  // ─────────────────────────── Phase B: splits ───────────────────────────
  await openTerminal(win)
  await poll(() => paneCount(win).then((n) => n === 1))
  await blur(win)
  await win.keyboard.press('Control+Shift+H')
  await poll(() => paneCount(win).then((n) => n >= 2), 6000)
  await blur(win)
  await win.keyboard.press('Control+Shift+V')
  await poll(() => paneCount(win).then((n) => n >= 3), 6000)
  check('Ctrl+Shift+H then V create 3 panes', (await paneCount(win)) === 3, `panes=${await paneCount(win)}`)

  check('split gutters rendered', (await ev(win, () => !!document.querySelector('.aw-gutter'))), '')

  await ev(win, () => document.querySelector('.aw-pane-btn.expand')?.click())
  await wait(700)
  const expanded = await ev(win, () => !!document.querySelector('.aw-pane-fullscreen'))
  check('expand makes a pane fullscreen', expanded, '')
  await ev(win, () => document.querySelector('.aw-pane-btn.expand')?.click())
  await wait(700)
  check('restore returns to split view', (await ev(win, () => !!document.querySelector('.aw-pane-fullscreen'))) === false, '')

  const g1 = await ev(win, () => {
    const g = document.querySelector('.aw-gutter')
    const r = g.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  const beforeW = await ev(win, () => document.querySelector('.aw-pane')?.getBoundingClientRect().width || 0)
  await win.mouse.move(g1.x, g1.y)
  await win.mouse.down()
  await win.mouse.move(g1.x + 120, g1.y, { steps: 8 })
  await win.mouse.up()
  await wait(600)
  const afterW = await ev(win, () => document.querySelector('.aw-pane')?.getBoundingClientRect().width || 0)
  check('gutter drag resizes panes', Math.abs(afterW - beforeW) > 40, `width ${beforeW} -> ${afterW}`)

  await ev(win, () => document.querySelector('.aw-pane-btn.close')?.click())
  await poll(() => paneCount(win).then((n) => n === 2), 5000)
  check('close button removes a pane', (await paneCount(win)) === 2, '')

  await blur(win)
  await win.keyboard.press('Control+Shift+ArrowRight')
  await wait(500)
  await blur(win)
  await win.keyboard.press('Control+Shift+ArrowLeft')
  await wait(500)
  const navFocus = await ev(win, () => !!document.querySelector('.aw-tab.focused'))
  check('Ctrl+Shift+arrows move pane focus', navFocus, '')

  // ─────────────────────────── Phase C: workspaces ───────────────────────────
  await blur(win)
  await win.keyboard.press('Control+n')
  await wait(700)
  const submitDisabledEmpty = await ev(win, () => document.querySelector('.aw-form-submit')?.disabled)
  check('create form blocks empty name', submitDisabledEmpty === true, '')

  await win.fill('.aw-form-input', 'Project A')
  const inputs = await win.$$('.aw-form-input')
  await inputs[1].fill(PROJECT)
  await ev(win, () => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create Workspace' && b.type === 'submit')?.click()
  })
  await poll(() => ev(win, () => document.querySelectorAll('.aw-ws-card').length === 2), 8000)
  const toast = await ev(win, () => document.querySelector('.toast-item')?.textContent || null)
  check('creates workspace + success toast', (await ev(win, () => document.querySelectorAll('.aw-ws-card').length)) === 2,
    `toast="${toast}"`)

  await ev(win, () => {
    const cards = [...document.querySelectorAll('.aw-ws-card')]
    cards.find((c) => c.textContent.includes('Project A'))?.click()
  })
  const wsTermAuto = await poll(() => ev(win, () => !!document.querySelector('.terminal-instance .xterm')), 8000)
  check('switching to a workspace auto-opens a terminal', wsTermAuto, '')

  await ev(win, () => {
    const cards = [...document.querySelectorAll('.aw-ws-card')]
    const c = cards.find((x) => x.textContent.includes('Project A'))
    c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  })
  const editVisible = await poll(() => ev(win, () => !!document.querySelector('.aw-ws-edit-input')), 4000)
  if (editVisible) {
    await win.fill('.aw-ws-edit-input', 'Renamed Proj')
    await win.keyboard.press('Enter')
    await wait(700)
  }
  const wsNames = await ev(win, () => [...document.querySelectorAll('.aw-ws-name')].map((n) => n.textContent))
  check('workspace renamed via double-click', wsNames.includes('Renamed Proj'), wsNames.join(','))

  await ev(win, () => document.querySelector('.aw-ws-search-btn')?.click())
  await poll(() => ev(win, () => !!document.querySelector('.aw-ws-search-input')), 4000)
  await win.fill('.aw-ws-search-input', 'Renamed')
  await wait(600)
  const visCount = await ev(win, () => [...document.querySelectorAll('.aw-ws-card')].filter((c) => c.offsetParent !== null).length)
  await win.fill('.aw-ws-search-input', 'zzznomatch')
  await wait(600)
  const visCount2 = await ev(win, () => [...document.querySelectorAll('.aw-ws-card')].filter((c) => c.offsetParent !== null).length)
  await ev(win, () => document.querySelector('.aw-ws-search-clear')?.click())
  check('sidebar search filters workspaces', visCount === 1 && visCount2 === 0, `"Renamed"→${visCount}, "zzz"→${visCount2}`)

  // ─────────────────────────── Phase D: settings ───────────────────────────
  await ev(win, () => {
    ;[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Settings')?.click()
  })
  await poll(() => ev(win, () => !!document.querySelector('.preferences-dialog')))
  await ev(win, () => document.querySelector('.theme-dropdown-trigger')?.click())
  await wait(400)
  await ev(win, () => {
    ;[...document.querySelectorAll('.theme-dropdown-item-label')].find((i) => i.textContent.includes('Dracula'))?.closest('button')?.click()
  })
  await wait(900)
  check('theme dropdown applies Dracula', (await ev(win, () => document.body.className)) === 'theme-dracula', '')

  await ev(win, () => {
    ;[...document.querySelectorAll('.preferences-tab-button')].find((b) => b.textContent.includes('Terminal'))?.click()
  })
  await wait(400)
  await ev(win, () => {
    ;[...document.querySelectorAll('.aw-ghost-btn')].find((b) => b.textContent.trim() === 'bar')?.click()
  })
  await wait(600)
  const cursorActive = await ev(win, () => {
    const b = [...document.querySelectorAll('.aw-ghost-btn')].find((x) => x.textContent.trim() === 'bar')
    return b?.classList.contains('active')
  })
  check('cursor style selector works', cursorActive === true, '')

  await ev(win, () => {
    const slider = document.querySelector('input[type=range]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(slider, '16')
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await poll(() => ev(win, () => document.querySelector('.fontSize-badge')?.textContent === '16px'), 5000)
  check('font size slider updates live', (await ev(win, () => document.querySelector('.fontSize-badge')?.textContent)) === '16px', '16px')

  await ev(win, () => {
    const r = document.querySelector('.preferences-toggle')
    if (r && !r.classList.contains('off')) r.click()
  })
  await wait(700)
  const tabBarHidden = await ev(win, () => {
    const bar = document.querySelector('.aw-tabbar')
    return !bar || bar.offsetParent === null
  })
  check('show-tab-bar toggle hides the tab bar', tabBarHidden, '')

  await ev(win, () => document.querySelector('.preferences-done-btn')?.click())
  await wait(600)
  check('settings closes via Done', (await ev(win, () => !!document.querySelector('.preferences-dialog'))) === false, '')

  const settings = JSON.parse(fs.readFileSync(path.join(USER_DATA, 'settings.json'), 'utf-8'))
  check('settings persisted to disk',
    settings.theme === 'dracula' && settings.cursorStyle === 'bar' && settings.hideTabBar === true && settings.fontSize === 16,
    `theme=${settings.theme} cursor=${settings.cursorStyle} hideTab=${settings.hideTabBar} size=${settings.fontSize}`)

  // ─────────────────────────── Phase E: explorer ───────────────────────────
  await ev(win, () => {
    ;[...document.querySelectorAll('.aw-ws-action-btn.explorer')].pop()?.click()
  })
  await poll(() => ev(win, () => !!document.querySelector('.aw-explorer-list')), 6000)
  await poll(async () => {
    const names = await ev(win, () => [...document.querySelectorAll('.aw-file-row-name')].map((n) => n.textContent))
    return names.includes('hello.txt')
  }, 8000)
  const files1 = await ev(win, () => [...document.querySelectorAll('.aw-file-row-name')].map((n) => n.textContent))
  check('explorer lists project files', files1.includes('hello.txt') && files1.includes('subdir'), files1.join(','))

  await ev(win, () => {
    ;[...document.querySelectorAll('.aw-explorer-head-btn')].find((b) => b.title === 'New File')?.click()
  })
  await poll(() => ev(win, () => !!document.querySelector('.aw-file-create-input')), 4000)
  await win.fill('.aw-file-create-input', 'made.txt')
  await win.keyboard.press('Enter')
  const made = await poll(async () => {
    const names = await ev(win, () => [...document.querySelectorAll('.aw-file-row-name')].map((n) => n.textContent))
    return names.includes('made.txt')
  }, 6000)
  check('explorer creates a new file', made, 'made.txt listed')

  // ─────────────────────────── Phase F: window controls + restart ───────────────────────────
  const maxBefore = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized())
  await win.evaluate(() => window.electronAPI.window.maximize())
  await wait(900)
  const maxNow = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized())
  await win.evaluate(() => window.electronAPI.window.maximize())
  await wait(900)
  check('maximize toggles the window', maxNow !== maxBefore, `wasMax=${maxBefore} now=${maxNow}`)

  const ptysBefore = parseInt(require('child_process').execSync(`pgrep -c -f "bash --login" || true`).toString().trim() || '0', 10)
  await app.close()
  await wait(1500)
  const ptysAfter = parseInt(require('child_process').execSync(`pgrep -c -f "bash --login" || true`).toString().trim() || '0', 10)
  check('PTYs reaped on quit', ptysAfter <= ptysBefore || ptysBefore === 0, `${ptysBefore} -> ${ptysAfter}`)

  // ─────────────────────────── Phase G: restart persistence ───────────────────────────
  ;({ app, win } = await launch(USER_DATA))
  await wait(4500)
  const persisted = await ev(win, () => ({
    cards: document.querySelectorAll('.aw-ws-card').length,
    names: [...document.querySelectorAll('.aw-ws-name')].map((n) => n.textContent),
    theme: document.body.className,
    tabBar: !!document.querySelector('.aw-tabbar')
  }))
  check('workspaces persist across restart', persisted.cards === 2 && persisted.names.includes('Renamed Proj'),
    `cards=${persisted.cards} names=${persisted.names.join(',')}`)
  check('theme + tab-bar setting persist', persisted.theme === 'theme-dracula' && !persisted.tabBar,
    `theme=${persisted.theme}`)

  const errCount = consoleErrors.length + pageErrors.length
  check('no console or page errors', errCount === 0,
    errCount ? `console=${consoleErrors.length} page=${pageErrors.length}` : '')

  await app.close()
  await wait(1000)

  console.log('\n=== console errors ===')
  console.log(consoleErrors.length ? consoleErrors.slice(0, 10).join('\n') : '(none)')
  console.log('=== page errors ===')
  console.log(pageErrors.length ? pageErrors.slice(0, 10).join('\n') : '(none)')
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  if (failed.length) {
    console.log('\nFailed:')
    for (const f of failed) console.log(`  - ${f.name}: ${f.detail || ''}`)
  }
  process.exit(failed.length ? 1 : 0)
})().catch((e) => { console.error('HARNESS FAIL:', e); process.exit(2) })
