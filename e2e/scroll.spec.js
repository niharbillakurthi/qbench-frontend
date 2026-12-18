import { test, expect } from '@playwright/test'
import { assertScrolledToTop, PUBLIC_ROUTES } from './helpers.js'

test.describe('scroll restoration', () => {
  test('navigating between pages starts at the top', async ({ page }) => {
    test.skip(test.info().project.name !== '1440', 'run once on desktop viewport')

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route.path)
      await page.waitForLoadState('domcontentloaded')
      await assertScrolledToTop(page)
    }
  })

  test('Back restores previous scroll position', async ({ page }) => {
    test.skip(test.info().project.name !== '1440', 'run once on desktop viewport')

    await page.goto('/courses')
    await page.waitForLoadState('networkidle')
    const scrolled = await page.evaluate(() => {
      const spacer = document.createElement('div')
      spacer.id = 'e2e-scroll-spacer'
      spacer.style.height = '3000px'
      document.body.appendChild(spacer)
      const se = document.scrollingElement || document.documentElement
      se.scrollTop = 900
      return se.scrollTop
    })
    expect(scrolled).toBeGreaterThan(200)

    await page.getByRole('link', { name: /Sign in/i }).first().click()
    await expect(page).toHaveURL(/\/login/)
    await assertScrolledToTop(page)

    await page.goBack()
    await expect(page).toHaveURL(/\/courses/)
    await expect.poll(async () => page.evaluate(() => window.scrollY || document.scrollingElement.scrollTop)).toBeGreaterThan(200)
  })

  test('hash links land below the sticky header', async ({ page }) => {
    test.skip(test.info().project.name !== '1440', 'run once on desktop viewport')
    await page.goto('/#setup')
    await page.waitForTimeout(400)
    const result = await page.evaluate(() => {
      const el = document.getElementById('setup')
      if (!el) return { found: false }
      const top = el.getBoundingClientRect().top
      return { found: true, top }
    })
    if (!result.found) {
      test.skip(true, 'Home page has no #setup section in this build')
    }
    expect(result.top).toBeGreaterThanOrEqual(96)
    expect(result.top).toBeLessThan(320)
  })
})
