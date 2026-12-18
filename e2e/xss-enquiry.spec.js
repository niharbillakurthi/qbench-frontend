import { test, expect } from '@playwright/test'
import { fillEnquiryForm } from './enquiry-helpers.js'

const XSS_PAYLOAD = `<script>alert('xss')</script><img src=x onerror=alert(1)>`

test('enquiry message XSS does not execute', async ({ page }) => {
  let dialogSeen = false
  page.on('dialog', () => {
    dialogSeen = true
  })

  await page.goto('/enquiry?course=q-bench')
  await expect(page.getByRole('heading', { name: 'Request access' })).toBeVisible({ timeout: 20_000 })

  await fillEnquiryForm(page, { message: XSS_PAYLOAD })

  const thanks = page.waitForURL(/\/enquiry\/thanks/, { timeout: 25_000 }).catch(() => null)
  const error = page.getByRole('alert').waitFor({ timeout: 25_000 }).catch(() => null)
  await Promise.race([thanks, error])

  await page.waitForTimeout(500)
  expect(dialogSeen).toBe(false)

  if (page.url().includes('/enquiry/thanks')) {
    await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
  }
})