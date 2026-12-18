import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

export const QBENCH = '/courses/q-bench'

export const PUBLIC_ROUTES = [
  { id: 'home', path: '/' },
  { id: 'courses', path: '/courses' },
  { id: 'course', path: QBENCH },
  { id: 'login', path: '/login' },
  { id: 'set-password', path: '/set-password' },
  { id: 'enquiry', path: '/enquiry' },
]

export const AUTH_ROUTES = [
  { id: 'my-courses', path: '/my-courses', role: 'student' },
  { id: 'profile', path: '/profile', role: 'student' },
  { id: 'admin-dashboard', path: '/admin', role: 'admin' },
  { id: 'admin-courses', path: '/admin/courses', role: 'admin' },
  { id: 'admin-media', path: '/admin/media', role: 'admin' },
  { id: 'admin-enquiries', path: '/admin/enquiries', role: 'admin' },
  { id: 'admin-students', path: '/admin/students', role: 'admin' },
  { id: 'admin-settings', path: '/admin/settings', role: 'admin' },
]

export async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => {
    const root = document.scrollingElement || document.documentElement
    return {
      scrollWidth: root.scrollWidth,
      innerWidth: window.innerWidth,
    }
  })
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1)
}

export async function assertScrolledToTop(page) {
  const y = await page.evaluate(() => window.scrollY)
  expect(y).toBe(0)
}

export async function assertNoCriticalAxe(page) {
  // Third-party embeds (YouTube/Vimeo) inject unsupported ARIA; exclude them.
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .exclude('iframe')
    .disableRules(['color-contrast']) // decorative / canvas overlays need a dedicated contrast pass
    .analyze()
  const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
  expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([])
}

export async function saveScreenshot(page, viewportName, routeId) {
  const dir = path.join('e2e', 'screenshots', viewportName)
  fs.mkdirSync(dir, { recursive: true })
  await page.screenshot({
    path: path.join(dir, `${routeId}.png`),
    fullPage: true,
  })
}

export function collectConsoleAndNetwork(page) {
  const errors = []
  const failed = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('response', (res) => {
    if (res.status() >= 500) failed.push(`${res.status()} ${res.url()}`)
  })
  return {
    errors,
    failed,
    assertClean(allowed = []) {
      const noisy = errors.filter((text) => !allowed.some((re) => re.test(text)))
      expect(noisy, noisy.join('\n')).toEqual([])
      expect(failed, failed.join('\n')).toEqual([])
    },
  }
}
