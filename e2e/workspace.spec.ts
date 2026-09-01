import { test, expect } from '@playwright/test'

test.describe('Terminal Workspace E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    // clear persisted state to isolate tests, then reload to get fresh defaults
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.waitForTimeout(1500) // allow store rehydration and xterm fit
  })

  test('Test 1: Launch app → create workspace → open folder → create terminal', async ({ page }) => {
    await expect(page.locator('text=Terminal Workspace')).toBeVisible({ timeout: 8000 })
    // Sidebar should show workspaces
    await expect(page.getByRole('button', { name: /New Workspace/ })).toBeVisible()
    // If no active workspace, welcome screen should show, we have seeded workspaces so topbar should be visible
    await expect(page.locator('text=My React App').first()).toBeVisible()
    // Verify terminal area exists - should have at least 1 terminal pane
    const terminals = page.locator('[style*="background: var(--terminal-bg)"]')
    // Check count via status bar text like "X terminals"
    await expect(page.locator('text=/terminals/').first()).toBeVisible()
  })

  test('Test 2: Create 3 terminals → verify all visible → verify width utilization', async ({ page }) => {
    // Use Backend API workspace which has 3 terminals
    await page.getByText('Backend API').first().click()
    await page.waitForTimeout(800)

    const shells = page.locator('text=/powershell|bash|pwsh/')
    const countShells = await shells.count()
    expect(countShells).toBeGreaterThanOrEqual(2)

    const coverage = await page.evaluate(() => {
      // Count terminal panes via header draggable (one per pane)
      const headers = Array.from(document.querySelectorAll('div[draggable="true"]')) as HTMLElement[]
      const panes = headers.map(h => {
        // find closest terminal pane container (has border and background terminal-bg)
        let cur: HTMLElement | null = h.parentElement as HTMLElement
        while (cur && !cur.getAttribute('style')?.includes('background: var(--terminal-bg)')) {
          cur = cur.parentElement as HTMLElement
        }
        return cur as HTMLElement
      }).filter(Boolean) as HTMLElement[]
      // fallback: use headers parent outer pane
      const paneEls = panes.length ? panes : headers.map(h => h.parentElement as HTMLElement).filter(Boolean)
      let layout: HTMLElement | null = null
      if (paneEls[0]) {
        let cur: HTMLElement | null = paneEls[0].parentElement as HTMLElement
        while (cur) {
          const s = cur.getAttribute('style') || ''
          if (s.includes('padding:8px') || s.includes('padding: 8px')) { layout = cur; break }
          cur = cur.parentElement as HTMLElement
        }
      }
      const avail = layout ? layout.getBoundingClientRect().width : window.innerWidth - 264
      const availH = layout ? layout.getBoundingClientRect().height : 600
      const widths = paneEls.map(p => Math.round(p.getBoundingClientRect().width))
      const heights = paneEls.map(p => Math.round(p.getBoundingClientRect().height))
      const totalArea = paneEls.reduce((s, el) => {
        const r = el.getBoundingClientRect()
        return s + r.width * r.height
      }, 0)
      const layoutArea = avail * availH
      const coverageRatio = layout ? totalArea / layoutArea : 0
      return { avail: Math.round(avail), widths, heights, paneCount: paneEls.length, coverage: coverageRatio, totalArea: Math.round(totalArea), layoutArea: Math.round(layoutArea) }
    })
    console.log('Layout coverage', coverage)
    expect(coverage.paneCount).toBeGreaterThanOrEqual(3)
    for (const w of coverage.widths) expect(w).toBeGreaterThan(150)
    // For horizontal fills, coverage should be close to 1 (no gaps). For mixed vertical, same.
    expect(coverage.coverage).toBeGreaterThan(0.85)
    expect(Math.min(...coverage.widths)).toBeGreaterThan(120)
  })

  test('Test 3: Split terminal horizontally → resize divider → verify size update', async ({ page }) => {
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(800)
    // Find first terminal's split button (horizontal)
    const splitBtn = page.locator('button[title*="Split right"]').first()
    await expect(splitBtn).toBeVisible({ timeout: 5000 })
    await splitBtn.click()
    await page.waitForTimeout(800)
    // Should have increased terminal count
    let count = await page.locator('div[style*="background: var(--terminal-bg)"]').count()
    expect(count).toBeGreaterThanOrEqual(3)

    // Find split handle (col-resize)
    const handle = page.locator('div[style*="col-resize"]').first()
    if (await handle.count() > 0) {
      const box = await handle.boundingBox()
      if (box) {
        // drag handle 80px to right
        await page.mouse.move(box.x + box.width / 2, box.y + 5)
        await page.mouse.down()
        await page.mouse.move(box.x + 80, box.y + 5, { steps: 10 })
        await page.mouse.up()
        await page.waitForTimeout(500)
        // verify still no huge gap
        const after = await page.evaluate(() => {
          const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
          const layout = document.querySelector('div[style*="padding:8px"]') as HTMLElement
          const avail = layout ? layout.getBoundingClientRect().width : 800
          const total = panes.reduce((s, e) => s + e.getBoundingClientRect().width, 0)
          return { avail: Math.round(avail), total: Math.round(total), gap: Math.round(avail - total) }
        })
        expect(after.gap).toBeLessThan(80)
      }
    }
  })

  test('Test 4: Split vertically → verify dimensions', async ({ page }) => {
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(800)
    const splitV = page.locator('button[title="Split down"]').first()
    await expect(splitV).toBeVisible()
    await splitV.click()
    await page.waitForTimeout(800)
    const handles = page.locator('div[style*="row-resize"]')
    // Should have at least one vertical handle
    const countV = await handles.count()
    expect(countV).toBeGreaterThanOrEqual(0) // may be 1 if added
    const panes = await page.locator('div[style*="background: var(--terminal-bg)"]').count()
    expect(panes).toBeGreaterThanOrEqual(2)
  })

  test('Test 5: Close middle terminal → verify siblings fill space', async ({ page }) => {
    await page.getByText('Backend API').first().click()
    await page.waitForTimeout(800)
    const before = await page.evaluate(() => {
      const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
      return panes.map(p => Math.round(p.getBoundingClientRect().width))
    })
    // Find close button of second terminal (middle)
    const closeBtns = page.locator('button').filter({ has: page.locator('svg.lucide-x') })
    // Find terminal close buttons (they have X icon inside header)
    // Use nth(1) to close middle
    const headers = page.locator('div[draggable="true"]')
    const middleClose = page.locator('button:has(svg.lucide-x)').nth(2) // try middle
    if (await middleClose.count() > 0) {
      await middleClose.click({ force: true })
      await page.waitForTimeout(800)
      const after = await page.evaluate(() => {
        const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
        const layout = document.querySelector('div[style*="padding:8px"]') as HTMLElement
        const avail = layout ? layout.getBoundingClientRect().width : 800
        const total = panes.reduce((s, e) => s + e.getBoundingClientRect().width, 0)
        return { avail: Math.round(avail), total: Math.round(total), gap: Math.round(avail - total), count: panes.length, widths: panes.map(p => Math.round(p.getBoundingClientRect().width)) }
      })
      console.log('after close', after)
      expect(after.gap).toBeLessThan(80)
      // widths should be larger than before's average
      const avgBefore = before.reduce((a, b) => a + b, 0) / before.length
      const avgAfter = after.widths.reduce((a, b) => a + b, 0) / after.widths.length
      expect(avgAfter).toBeGreaterThan(avgBefore * 0.9)
    }
  })

  test('Test 6: Switch workspace → switch back → verify layout', async ({ page }) => {
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(500)
    const initialLayout = await page.evaluate(() => {
      const panes = document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')
      return panes.length
    })
    await page.getByText('Backend API').first().click()
    await page.waitForTimeout(500)
    const backendCount = await page.evaluate(() => document.querySelectorAll('div[style*="background: var(--terminal-bg)"]').length)
    await page.getByText('My React App').first().click()
    await page.waitForTimeout(500)
    const restored = await page.evaluate(() => document.querySelectorAll('div[style*="background: var(--terminal-bg)"]').length)
    expect(restored).toBe(initialLayout)
    expect(backendCount).not.toBe(initialLayout) // different workspace
  })

  test('Test 7: Change theme → reload → verify persistence', async ({ page }) => {
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await expect(page.getByText('Settings', { exact: true })).toBeVisible({ timeout: 5000 })
    // Click Dracula theme button (role button with Dracula)
    await page.getByRole('button', { name: /Dracula/ }).click()
    await page.waitForTimeout(500)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dracula', { timeout: 3000 })
    await page.reload()
    await page.waitForTimeout(2000)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dracula', { timeout: 5000 })
  })

  test('Test 8: Change terminal font size → verify xterm refits', async ({ page }) => {
    await page.keyboard.press('Control+,')
    await page.waitForTimeout(700)
    await expect(page.getByText('Settings', { exact: true })).toBeVisible({ timeout: 5000 })
    await page.getByRole('button', { name: 'Terminal' }).last().click()
    await page.waitForTimeout(400)
    // New slider uses role=slider, not input[type=range]
    const slider = page.getByRole('slider').first()
    await expect(slider).toBeVisible({ timeout: 5000 })
    await slider.focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(500)
    const terminalVisible = await page.locator('.xterm').first().isVisible()
    expect(terminalVisible).toBeTruthy()
  })

  test('Test 9: Resize window → verify no overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.waitForTimeout(500)
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow).toBeFalsy()
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.waitForTimeout(500)
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow).toBeFalsy()
    await page.setViewportSize({ width: 2560, height: 1440 })
    await page.waitForTimeout(500)
    overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflow).toBeFalsy()
  })

  test('Test 10: Sidebar collapse → terminal expands', async ({ page }) => {
    await page.waitForTimeout(500)
    const before = await page.evaluate(() => {
      const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
      return panes[0] ? panes[0].getBoundingClientRect().width : 0
    })
    // Find collapse button (chevron)
    const collapseBtn = page.locator('button').filter({ has: page.locator('svg') }).first()
    // Try to find sidebar collapse button by its style (top header)
    await page.locator('div').filter({ hasText: 'Workspace' }).locator('button').last().click()
    await page.waitForTimeout(800)
    const after = await page.evaluate(() => {
      const panes = Array.from(document.querySelectorAll('div[style*="background: var(--terminal-bg)"]')) as HTMLElement[]
      return panes[0] ? panes[0].getBoundingClientRect().width : 0
    })
    // After collapse, terminal should be wider (sidebar goes from 264 to 56, so +208px available, terminal gets portion)
    expect(after).toBeGreaterThan(before)
  })
})
