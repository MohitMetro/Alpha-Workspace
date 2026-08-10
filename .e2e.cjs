const { _electron: electron } = require('playwright')
const fs = require('fs')
const os = require('os')
const path = require('path')

const ROOT = '/home/keyur/Documents/personal/Alpha-Workspace'
const USER_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-e2e-'))
const PROJECT = fs.mkdtempSync(path.join(os.tmpdir(), 'aw-proj-'))
fs.writeFileSync(path.join(PROJECT, 'hello.txt'), 'hi')
fs.mkdirSync(path.join(PROJECT, 'subdir'))

const results = []
const consoleErrors = []
const pageErrors = []
let win

function check(name, pass, detail) {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function termText() {
  return win.evaluate(() => {
    const rows = document.querySelectorAll('.xterm-rows')
    return Array.from(rows).map((r) => r.textContent).join('\n')
  })
}

;(async () => {
  const app = await electron.launch({
    args: ['out/main/index.js', '--no-sandbox', '--disable-gpu', `--user-data-dir=${USER_DATA}`],
    cwd: ROOT
  })
  win = await app.firstWindow()
  win.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  win.on('pageerror', (e) => pageErrors.push(e.message))
  await wait(4000)

  // 1. Boot + auto-created workspace
  const boot = await win.evaluate(() => ({
    cards: document.querySelectorAll('.aw-ws-card').length,
    title: document.querySelector('.aw-titlebar-title')?.textContent
  }))
  check('boots and auto-creates a workspace', boot.cards === 1, `cards=${boot.cards} title=${boot.title}`)

  // 2. A terminal spawned and the shell is live.
  // Fresh boot lands on the empty state — loadWorkspaces sets activeWorkspaceId
  // directly rather than going through setActiveWorkspace, so no terminal is
  // auto-created. Open one the way a user would.
  const hadEmptyState = await win.evaluate(() => !!document.querySelector('.aw-empty'))
  check('fresh boot shows empty state (no auto terminal)', hadEmptyState, '')
  await win.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('New Terminal'))?.click()
  })
  await wait(3000)
  let text = await termText()
  check('terminal pane rendered', (await win.evaluate(() => !!document.querySelector('.terminal-instance .xterm'))), '')
  check('shell produced a prompt', text.trim().length > 0, `${text.trim().slice(0, 40)}…`)

  // 3. Run a real command through the PTY
  await win.click('.terminal-instance')
  await win.keyboard.type('echo AW_E2E_OK_$((6*7))')
  await win.keyboard.press('Enter')
  await wait(1800)
  text = await termText()
  check('PTY executes commands', text.includes('AW_E2E_OK_42'), text.includes('AW_E2E_OK_42') ? '' : 'marker not found')

  // 4. Split pane via keyboard shortcut
  const blur = () => win.evaluate(() => { document.activeElement?.blur(); document.body.focus() })
  const before = await win.evaluate(() => document.querySelectorAll('.aw-pane').length)
  // Chords only reach App's handler when the terminal textarea is not focused.
  const splitWithTermFocus = await (async () => {
    await win.click('.terminal-instance')
    await win.keyboard.press('Control+Shift+H')
    await wait(1000)
    return win.evaluate(() => document.querySelectorAll('.aw-pane').length)
  })()
  check('shortcuts work while terminal focused', splitWithTermFocus > before,
    `panes stayed at ${splitWithTermFocus} — xterm-helper-textarea swallows the chord`)
  await blur()
  await win.keyboard.press('Control+Shift+H')
  await wait(1500)
  const after = await win.evaluate(() => document.querySelectorAll('.aw-pane').length)
  check('Ctrl+Shift+H splits the pane', after > before, `${before} -> ${after} panes`)

  // 5. Gutter present and draggable
  check('split gutter rendered', (await win.evaluate(() => !!document.querySelector('.aw-gutter'))), '')

  // 6. Tab bar reflects both terminals
  const tabs = await win.evaluate(() => document.querySelectorAll('.aw-tab').length)
  check('tab bar tracks terminals', tabs === 2, `${tabs} tabs`)

  // 7. Theme switch repaints and ambient effects follow
  await win.evaluate(() => {
    const btns = [...document.querySelectorAll('button')]
    btns.find((b) => b.getAttribute('aria-label') === 'Settings')?.click()
  })
  await wait(700)
  const dialogOpen = await win.evaluate(() => !!document.querySelector('.preferences-dialog'))
  check('settings dialog opens', dialogOpen, '')
  await win.evaluate(() => document.querySelector('.theme-dropdown-trigger')?.click())
  await wait(400)
  await win.evaluate(() => {
    const items = [...document.querySelectorAll('.theme-dropdown-item-label')]
    items.find((i) => i.textContent.includes('Tokyo Night'))?.closest('button')?.click()
  })
  await wait(900)
  const themed = await win.evaluate(() => ({
    body: document.body.className,
    accent: getComputedStyle(document.body).getPropertyValue('--accent').trim()
  }))
  check('theme switch applies', themed.body === 'theme-tokyo-night', `${themed.body} accent=${themed.accent}`)
  await win.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Done')?.click()
  })
  await wait(500)

  // 8. Settings persisted to disk
  const settingsPath = path.join(USER_DATA, 'settings.json')
  let persisted = {}
  try { persisted = JSON.parse(fs.readFileSync(settingsPath, 'utf-8')) } catch {}
  check('settings persist to settings.json', persisted.theme === 'tokyo-night', `theme=${persisted.theme}`)

  // 9. Sidebar toggle
  await blur()
  await win.keyboard.press('Control+\\')
  await wait(600)
  const closed = await win.evaluate(() => !!document.querySelector('.aw-sidebar.closed'))
  await blur()
  await win.keyboard.press('Control+\\')
  await wait(600)
  const reopened = await win.evaluate(() => !document.querySelector('.aw-sidebar.closed'))
  check('sidebar toggles with Ctrl+\\', closed && reopened, `closed=${closed} reopened=${reopened}`)

  // 10. Create a workspace with a real project path
  await blur()
  await win.keyboard.press('Control+n')
  await wait(700)
  await win.fill('.aw-form-input', 'E2E Project')
  const inputs = await win.$$('.aw-form-input')
  await inputs[1].fill(PROJECT)
  await win.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create Workspace' && b.type === 'submit')?.click()
  })
  await wait(2500)
  const wsCount = await win.evaluate(() => document.querySelectorAll('.aw-ws-card').length)
  check('creates a workspace with a project path', wsCount === 2, `${wsCount} workspaces`)

  // 11. File explorer lists the project
  await win.evaluate(() => {
    ;[...document.querySelectorAll('.aw-ws-action-btn.explorer')].pop()?.click()
  })
  await wait(1800)
  const names = await win.evaluate(() =>
    [...document.querySelectorAll('.aw-file-row-name')].map((n) => n.textContent)
  )
  check('file explorer lists project files', names.includes('hello.txt') && names.includes('subdir'), names.join(','))

  // 12. Toast surfaced on create
  // 13. Delete workspace through the confirm dialog
  await win.evaluate(() => {
    ;[...document.querySelectorAll('.aw-ws-action-btn.danger')].pop()?.click()
  })
  await wait(700)
  const confirmShown = await win.evaluate(() => !!document.querySelector('.confirm-dialog'))
  await win.evaluate(() => {
    ;[...document.querySelectorAll('.confirm-btn')].find((b) => b.textContent.trim() === 'Delete')?.click()
  })
  await wait(2000)
  const afterDelete = await win.evaluate(() => document.querySelectorAll('.aw-ws-card').length)
  check('deletes a workspace with confirmation', confirmShown && afterDelete === 1, `confirm=${confirmShown} remaining=${afterDelete}`)

  // 14. Ambient effects mounted only on idle surfaces
  const ambient = await win.evaluate(() => ({
    glitchWhileTerminalsLive: !!document.querySelector('.aw-glitch'),
    panes: document.querySelectorAll('.aw-pane').length
  }))
  check('glitch canvas absent while terminals are live', !ambient.glitchWhileTerminalsLive, `panes=${ambient.panes}`)

  // 15. PTY cleanup on quit
  const ptysBefore = parseInt(require('child_process').execSync(
    `pgrep -c -f "bash --login" || true`).toString().trim() || '0', 10)
  await app.close()
  await wait(1500)
  const ptysAfter = parseInt(require('child_process').execSync(
    `pgrep -c -f "bash --login" || true`).toString().trim() || '0', 10)
  check('PTYs reaped on quit', ptysAfter < ptysBefore || ptysBefore === 0, `${ptysBefore} -> ${ptysAfter}`)

  console.log('\n=== console errors ===')
  console.log(consoleErrors.length ? consoleErrors.join('\n') : '(none)')
  console.log('=== page errors ===')
  console.log(pageErrors.length ? pageErrors.join('\n') : '(none)')
  const failed = results.filter((r) => !r.pass)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exit(failed.length ? 1 : 0)
})().catch((e) => { console.error('HARNESS FAIL:', e.message); process.exit(2) })
