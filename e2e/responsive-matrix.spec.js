import { test, expect } from '@playwright/test'
import {
  AUTH_ROUTES,
  PUBLIC_ROUTES,
  assertNoCriticalAxe,
  assertNoHorizontalOverflow,
  assertScrolledToTop,
  collectConsoleAndNetwork,
  saveScreenshot,
} from './helpers.js'
import { adminCredsConfigured, adminLogin, studentLogin } from './auth-helpers.js'

test.describe('responsive matrix', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`public ${route.id}`, async ({ page }, testInfo) => {
      const monitor = collectConsoleAndNetwork(page)
      await page.goto(route.path)
      await page.waitForLoadState('domcontentloaded')
      await expect(page.locator('body')).toBeVisible()
      await assertScrolledToTop(page)
      await assertNoHorizontalOverflow(page)
      await assertNoCriticalAxe(page)
      await saveScreenshot(page, testInfo.project.name, route.id)
      monitor.assertClean([
        /ResizeObserver|favicon|Download the React DevTools|compute-pressure|Permissions policy violation/i,
      ])
    })
  }

  test('locked module has no horizontal overflow', async ({ page }, testInfo) => {
    await page.goto('/courses/q-bench')
    await page.waitForLoadState('networkidle')
    const lockedLink = page.locator('a[href*="/modules/"]').first()
    if (!(await lockedLink.isVisible().catch(() => false))) {
      test.skip(true, 'No module links on course page')
    }
    await lockedLink.click()
    await page.waitForLoadState('domcontentloaded')
    await assertNoHorizontalOverflow(page)
    await assertScrolledToTop(page)
    await saveScreenshot(page, testInfo.project.name, 'locked-module')
  })

  test('student routes', async ({ page }, testInfo) => {
    const email = process.env.PLAYWRIGHT_STUDENT_EMAIL
    const password = process.env.PLAYWRIGHT_STUDENT_PASSWORD
    test.skip(!email || !password, 'Set PLAYWRIGHT_STUDENT_EMAIL and PLAYWRIGHT_STUDENT_PASSWORD')
    await studentLogin(page, email, password)
    for (const route of AUTH_ROUTES.filter((r) => r.role === 'student')) {
      const monitor = collectConsoleAndNetwork(page)
      await page.goto(route.path)
      await page.waitForLoadState('domcontentloaded')
      await assertNoHorizontalOverflow(page)
      await saveScreenshot(page, testInfo.project.name, route.id)
      monitor.assertClean([/ResizeObserver|favicon/i])
    }
  })

  test('admin routes', async ({ page }, testInfo) => {
    test.skip(!adminCredsConfigured(), 'Set PLAYWRIGHT_ADMIN_EMAIL and PLAYWRIGHT_ADMIN_PASSWORD')
    await adminLogin(page)
    for (const route of AUTH_ROUTES.filter((r) => r.role === 'admin')) {
      await page.goto(route.path)
      await page.waitForLoadState('domcontentloaded')
      await assertNoHorizontalOverflow(page)
      await saveScreenshot(page, testInfo.project.name, route.id)
    }
  })
})
