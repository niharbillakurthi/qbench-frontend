import { test, expect } from '@playwright/test'
import { assertNoHorizontalOverflow, collectConsoleAndNetwork } from './helpers.js'

test('home shows four series cards and no WebGL canvas', async ({ page }) => {
  test.skip(test.info().project.name !== '1440' && test.info().project.name !== '360', 'desktop and 360 only')
  const logs = collectConsoleAndNetwork(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/hands-on hardware training/i)
  const cards = page.locator('#qbench-family article')
  await expect(cards).toHaveCount(4)
  await expect(cards.nth(0)).toContainText('QBench')
  await expect(cards.nth(1)).toContainText('QBench-Sens')
  await expect(cards.nth(2)).toContainText('Coming soon')
  await expect(cards.nth(3)).toContainText('Coming soon')
  await expect(page.locator('canvas')).toHaveCount(0)
  await assertNoHorizontalOverflow(page)
  logs.assertClean([/favicon/i, /Download the React DevTools/i])
})

test('coming soon course hides syllabus', async ({ page }) => {
  test.skip(test.info().project.name !== '1440', 'once on desktop')
  await page.goto('/courses/qbench-comm')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Notify me/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Syllabus' })).toHaveCount(0)
})

test('QBench tour link opens bench tour in a new tab', async ({ page, context }) => {
  test.skip(test.info().project.name !== '1440', 'once on desktop')
  await page.goto('/courses/q-bench')
  const tour = page.getByRole('link', { name: 'Tour the hardware (opens in a new tab)' }).first()
  await expect(tour).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('link', { name: 'Tour the hardware (opens in a new tab)' })).toHaveCount(2)
  await expect(tour).toHaveAttribute('target', '_blank')
  await expect(tour).toHaveAttribute('rel', /noopener/)
  const popupPromise = context.waitForEvent('page')
  await tour.click()
  const popup = await popupPromise
  await popup.waitForURL(/\/bench-tour/)
  await expect(popup.getByRole('button', { name: 'Back to course' })).toBeVisible()
})
