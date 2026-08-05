const { _electron: electron } = require('playwright')
const fs=require('fs'),os=require('os'),path=require('path')
const UD = fs.mkdtempSync(path.join(os.tmpdir(),'aw-probe-'))
;(async () => {
  const app = await electron.launch({ args:['out/main/index.js','--no-sandbox','--disable-gpu',`--user-data-dir=${UD}`], cwd:'/home/keyur/Documents/personal/Alpha-Workspace' })
  const win = await app.firstWindow()
  await new Promise(r=>setTimeout(r,4000))
  await win.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>b.textContent.includes('New Terminal'))?.click()})
  await new Promise(r=>setTimeout(r,3000))

  // What element actually receives keydown while a terminal is focused?
  const focused = await win.evaluate(()=>{
    const a = document.activeElement
    return { tag: a?.tagName, cls: a?.className, isTextarea: a instanceof HTMLTextAreaElement }
  })
  console.log('activeElement with terminal focused:', JSON.stringify(focused))

  const panesBefore = await win.evaluate(()=>document.querySelectorAll('.aw-pane').length)
  await win.keyboard.press('Control+Shift+H')
  await new Promise(r=>setTimeout(r,1200))
  const panesAfterTermFocus = await win.evaluate(()=>document.querySelectorAll('.aw-pane').length)

  // Now move focus off the terminal (click the sidebar) and retry the same chord.
  await win.evaluate(()=>{ document.querySelector('.aw-sidebar-brand')?.dispatchEvent(new MouseEvent('click',{bubbles:true})); document.activeElement?.blur(); document.body.focus() })
  await new Promise(r=>setTimeout(r,400))
  const focused2 = await win.evaluate(()=>document.activeElement?.tagName)
  await win.keyboard.press('Control+Shift+H')
  await new Promise(r=>setTimeout(r,1200))
  const panesAfterBodyFocus = await win.evaluate(()=>document.querySelectorAll('.aw-pane').length)

  console.log(`panes: start=${panesBefore} afterChord(termFocus)=${panesAfterTermFocus} activeEl=${focused2} afterChord(bodyFocus)=${panesAfterBodyFocus}`)
  await app.close()
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)})
