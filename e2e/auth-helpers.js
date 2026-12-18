import { expect } from '@playwright/test'
import { totpCode } from './totp.js'

export function adminCredsConfigured() {
  return Boolean(process.env.PLAYWRIGHT_ADMIN_EMAIL && process.env.PLAYWRIGHT_ADMIN_PASSWORD)
}

export async function adminLogin(page) {
  const email = process.env.PLAYWRIGHT_ADMIN_EMAIL
  const password = process.env.PLAYWRIGHT_ADMIN_PASSWORD
  if (!email || !password) {
    throw new Error('PLAYWRIGHT_ADMIN_EMAIL and PLAYWRIGHT_ADMIN_PASSWORD are required')
  }

  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  const codeField = page.locator('#code')
  if (await codeField.isVisible({ timeout: 8_000 }).catch(() => false)) {
    const secret = process.env.PLAYWRIGHT_ADMIN_TOTP_SECRET
    if (!secret) {
      throw new Error('PLAYWRIGHT_ADMIN_TOTP_SECRET is required when 2FA is enabled')
    }
    await codeField.fill(totpCode(secret))
    await page.getByRole('button', { name: 'Continue' }).click()
  }

  await expect(page).toHaveURL(/\/admin/, { timeout: 20_000 })
}

export async function studentLogin(page, email, password) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/(my-courses|courses)/, { timeout: 20_000 })
}