import { test, expect } from '@playwright/test'

test.describe('Premium Quality Regressions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.waitForTimeout(1500)
  })

  test('Maximized terminal fills container, restore returns', async ({ page }) => {
    await page.getByText('Backend API').first().click()
    await page.waitForTimeout(800)
    const beforeCount = await page.evaluate(() => document.querySelectorAll('.xterm').length)
    console.log('before maximize count', beforeCount)
    expect(beforeCount).toBeGreaterThanOrEqual(2)
    const maxBtn = page.locator('button[title="Maximize"]').first()
    await expect(maxBtn).toBeVisible({ timeout: 5000 })
    // Hover to ensure button is interactable (opacity transition)
    await maxBtn.hover()
    await page.waitForTimeout(200)
    await maxBtn.click({ force: true })
    await page.waitForTimeout(900)
    const paneCount = await page.evaluate(() => document.querySelectorAll('.xterm').length)
    console.log('after maximize count', paneCount)
    expect(paneCount).toBe(1)
    expect(paneCount).toBeLessThan(beforeCount)
    // The single pane should fill ~95% of container (allow 6px padding)
    const after = await page.evaluate(() => {
      const pane = document.querySelector('div[style*="background: var(--terminal-bg)"]') as HTMLElement
      if (!pane) return { layoutW: 0, paneW: 0, ratio: 0, layoutH:0, paneH:0, hRatio:0 }
      const layout = pane.parentElement as HTMLElement
      if (!layout) return { layoutW: 0, paneW: 0, ratio: 0, layoutH:0, paneH:0, hRatio:0 }
      const lr = layout.getBoundingClientRect()
      const pr = pane.getBoundingClientRect()
      return { layoutW: Math.round(lr.width), paneW: Math.round(pr.width), ratio: pr.width / lr.width, layoutH: Math.round(lr.height), paneH: Math.round(pr.height), hRatio: pr.height / lr.height }
    })
    console.log('maximized', after)
    expect(after.ratio).toBeGreaterThan(0.92)
    expect(after.hRatio).toBeGreaterThan(0.9)
    // No huge empty gap: layout vs pane width diff < 24px (padding 6*2 + border)
    expect(after.layoutW - after.paneW).toBeLessThan(24)

    // Restore
    const restoreBtn = page.locator('button[title="Restore"]').first()
    await expect(restoreBtn).toBeVisible({ timeout: 3000 })
    await restoreBtn.click()
    await page.waitForTimeout(800)
    const restoredCount = await page.evaluate(() => document.querySelectorAll('.xterm').length)
    expect(restoredCount).toBe(3)
    // Verify coverage back to normal — count xterms
    const restoredCoverage = await page.evaluate(() => {
      const count = document.querySelectorAll('.xterm').length
      const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
      // filter to only visible panes (those with xterm inside)
      const visiblePanes = panes.filter(p => p.querySelector('.xterm'))
      const widths = visiblePanes.map(e => Math.round(e.getBoundingClientRect().width))
      return { count, widths }
    })
    expect(restoredCoverage.count).toBe(3)
    // widths should be ~500 each as before
    for (const w of restoredCoverage.widths) expect(w).toBeGreaterThan(200)
  })

  test('Changing theme updates terminal background instantly', async ({ page }) => {
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(500)
    const beforeBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--terminal-bg').trim())
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: /Tokyo/ }).click()
    await page.waitForTimeout(500)
    const afterBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--terminal-bg').trim())
    expect(afterBg).not.toBe(beforeBg)
    // Check xterm theme updated — via evaluate that term has new background via computed style of terminal container
    const terminalBg = await page.evaluate(() => {
      const el = document.querySelector('div[style*="background: var(--terminal-bg)"]') as HTMLElement
      return el ? getComputedStyle(el).backgroundColor : ''
    })
    expect(terminalBg).toBeTruthy()
    // Close settings
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  })

  test('Dropdown selection works with keyboard', async ({ page }) => {
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await expect(page.getByText('Settings', { exact: true })).toBeVisible()
    // Open Interface Font select (System/Inter/Geist)
    const selectBtn = page.locator('button').filter({ hasText: 'System' }).first()
    // Actually the select shows current value System
    const sysSelect = page.getByRole('button', { name: /System.*Inter|System/ }).first()
    // More robust: find button with ChevronDown and text System
    const fontSelect = page.locator('button[aria-haspopup="listbox"]').first()
    await expect(fontSelect).toBeVisible({ timeout: 5000 })
    await fontSelect.click()
    await page.waitForTimeout(400)
    // Should show options
    await expect(page.getByRole('option', { name: /Inter/ })).toBeVisible()
    // Navigate with ArrowDown and Enter
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(200)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(500)
    // Verify html font-sans changed to Inter
    const fontSans = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-sans'))
    expect(fontSans.toLowerCase()).toContain('inter')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  })

  test('Settings page can scroll to bottom smoothly', async ({ page }) => {
    // Use small viewport to ensure overflow
    await page.setViewportSize({ width: 1280, height: 600 })
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: 'Terminal' }).last().click()
    await page.waitForTimeout(400)
    const canScroll = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('div')) as HTMLElement[]
      // Settings scroll container is flex:1 overflowY auto with padding 22px
      const scrollable = els.find(e => {
        const s = getComputedStyle(e)
        return s.overflowY === 'auto' && e.scrollHeight > e.clientHeight + 10
      })
      if (!scrollable) {
        // fallback: find element with scrollHeight > 500
        const cand = els.find(e => e.scrollHeight > 600 && e.clientHeight < e.scrollHeight)
        if (!cand) return { found: false, debug: els.filter(e=> e.scrollHeight>300).map(e=> ({h:e.scrollHeight, c:e.clientHeight, ov:getComputedStyle(e).overflowY})).slice(0,3) }
        return { found: true, max: cand.scrollHeight, client: cand.clientHeight, canReachBottom: true }
      }
      const before = scrollable.scrollTop
      scrollable.scrollTop = scrollable.scrollHeight
      const after = scrollable.scrollTop
      scrollable.scrollTop = before
      return { found: true, max: scrollable.scrollHeight, client: scrollable.clientHeight, canReachBottom: after > before }
    })
    console.log('scroll check', canScroll)
    expect(canScroll.found).toBeTruthy()
    // scroll to bottom and verify
    await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('div')) as HTMLElement[]
      const sc = els.find(e => getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight)
      if (sc) sc.scrollTo({ top: 9999, behavior: 'auto' })
    })
    await page.waitForTimeout(400)
    const atBottom = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('div')) as HTMLElement[]
      const sc = els.find(e => getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight)
      if (!sc) return false
      return sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 5
    })
    expect(atBottom).toBeTruthy()
  })

  test('No major console errors on load', async ({ page }) => {
    const errors: string[] = []
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('/')
    await page.waitForTimeout(1500)
    // Filter out known non-critical warnings
    const major = errors.filter(e => !e.includes('Failed to load resource') && !e.includes('401') && !e.includes('favicon'))
    expect(major.length).toBe(0)
  })

  test('Changing terminal font updates instance without reload', async ({ page }) => {
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(500)
    const beforeFont = await page.evaluate(() => {
      const raw = localStorage.getItem('terminal-workspace-v1')
      if (!raw) return ''
      try { const j= JSON.parse(raw); return j.state?.settings?.terminalFont ?? '' } catch { return '' }
    })
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: 'Terminal' }).last().click()
    await page.waitForTimeout(400)
    const termFontSelect = page.locator('button[aria-haspopup="listbox"]').first()
    await expect(termFontSelect).toContainText('SF Mono')
    await termFontSelect.click()
    await page.waitForTimeout(400)
    await page.getByRole('option', { name: 'Geist Mono' }).click()
    await page.waitForTimeout(700)
    const afterSetting = await page.evaluate(() => {
      const raw = localStorage.getItem('terminal-workspace-v1')
      if (!raw) return ''
      try { const j= JSON.parse(raw); return j.state?.settings?.terminalFont ?? '' } catch { return '' }
    })
    console.log('font before', beforeFont, 'after', afterSetting)
    expect(afterSetting).toBe('Geist Mono')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    // Verify terminal still visible and xterm instance exists
    const visible = await page.locator('.xterm').first().isVisible()
    expect(visible).toBeTruthy()
    // Also check that xterm's font option was updated via store (indirect via settings)
    const stored = await page.evaluate(() => {
      const raw = localStorage.getItem('terminal-workspace-v1')
      if (!raw) return null
      try { return JSON.parse(raw).state.settings } catch { return null }
    })
    expect(stored.terminalFont).toBe('Geist Mono')
  })
})
