import { test, expect } from '@playwright/test'
import { adminCredsConfigured, adminLogin, studentLogin } from './auth-helpers.js'
import { fillEnquiryForm } from './enquiry-helpers.js'

const QBENCH = '/courses/q-bench'

/** @type {Map<string, { email?: string; password?: string; temporaryPassword?: string }>} */
const journeyByProject = new Map()

function journeyState(testInfo) {
  const key = testInfo.project.name
  if (!journeyByProject.has(key)) journeyByProject.set(key, {})
  return journeyByProject.get(key)
}

test('J1 visitor: course intro, locked modules, enquiry thank-you', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== '1440', 'journeys run once on 1440')
  const state = journeyState(testInfo)

  await page.goto(QBENCH)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 })

  const playIntro = page.getByRole('button', { name: /play/i })
  if (await playIntro.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await playIntro.click()
  }
  const video = page.locator('video, iframe[src*="youtube"], iframe[src*="vimeo"]')
  await expect(video.first()).toBeVisible({ timeout: 15_000 })

  await expect(page.getByText('Modules are locked')).toBeVisible()

  await page.getByRole('link', { name: 'Enquire for access' }).first().click()
  await expect(page.getByRole('heading', { name: 'Request access' })).toBeVisible()

  const { email } = await fillEnquiryForm(page)
  state.email = email

  const rateLimited = page.getByRole('alert').filter({ hasText: /too many attempts/i })
  const thanksUrl = page.waitForURL(/\/enquiry\/thanks/, { timeout: 25_000 })
  await Promise.race([
    thanksUrl,
    rateLimited.waitFor({ state: 'visible', timeout: 25_000 }).then(() => 'limited'),
  ])
  if (await rateLimited.isVisible().catch(() => false)) {
    testInfo.skip(true, 'Enquiry rate limit reached on this IP')
  }
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()
})

test.describe.serial('J2–J5 authenticated journeys', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== '1440', 'journeys run once on 1440')
    test.skip(!adminCredsConfigured(), 'Set PLAYWRIGHT_ADMIN_EMAIL and PLAYWRIGHT_ADMIN_PASSWORD to run J2–J5')
    journeyState(testInfo)
  })

  test('J2 admin: login, grant access, copy temporary password', async ({ page }, testInfo) => {
    const state = journeyState(testInfo)

    await adminLogin(page)
    await page.goto('/admin/enquiries')

    if (state.email) {
      await page.getByPlaceholder(/Search/i).fill(state.email)
      await page.getByRole('button', { name: 'Search' }).click()
    }

    await expect(page.locator('table tbody tr, [class*="divide-y"] button').first()).toBeVisible({
      timeout: 20_000,
    })
    const row = page.locator('table tbody tr').first()
    if (await row.isVisible().catch(() => false)) {
      await row.click()
    } else {
      await page.locator('[class*="divide-y"] button').first().click()
    }

    const courseSelect = page.locator('select').filter({ has: page.locator('option', { hasText: 'Select course' }) })
    const courseValue = await courseSelect.inputValue()
    if (!courseValue) {
      await courseSelect.selectOption({ index: 1 })
    }

    await page.getByRole('button', { name: 'Grant access' }).click()
    await expect(page.getByText('Share with student')).toBeVisible({ timeout: 20_000 })

    const temporaryPassword = await page
      .locator('dt', { hasText: 'Temporary password' })
      .locator('xpath=following-sibling::dd[1]')
      .textContent()
    expect(temporaryPassword?.trim().length).toBeGreaterThanOrEqual(12)
    state.temporaryPassword = temporaryPassword.trim()

    await page.getByRole('button', { name: 'Copy' }).click()
  })

  test('J3 student: temp password, forced change, my courses, open module', async ({ page }, testInfo) => {
    const state = journeyState(testInfo)
    test.skip(!state.email || !state.temporaryPassword, 'J2 did not produce a temporary password')

    const studentPassword = `E2e!Pass${Date.now().toString(36)}9Z`

    await page.goto('/login')
    await page.getByLabel('Email').fill(state.email)
    await page.getByLabel('Password', { exact: true }).fill(state.temporaryPassword)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByRole('heading', { name: /create your new password/i })).toBeVisible({
      timeout: 15_000,
    })
    await page.getByLabel('New password').fill(studentPassword)
    await page.getByRole('button', { name: /create password/i }).click()

    await expect(page).toHaveURL(/\/my-courses/, { timeout: 25_000 })
    await expect(page.getByRole('heading', { name: 'My courses' })).toBeVisible()

    await page.getByRole('link', { name: /continue/i }).first().click()
    await expect(page.getByText('Modules are locked')).not.toBeVisible({ timeout: 15_000 })

    state.password = studentPassword
  })

  test('J4 student: second login signs out first session', async ({ browser }, testInfo) => {
    const state = journeyState(testInfo)
    test.skip(!state.email || !state.password, 'J3 did not complete student setup')

    const contextA = await browser.newContext()
    const contextB = await browser.newContext()
    const pageA = await contextA.newPage()
    const pageB = await contextB.newPage()

    await studentLogin(pageA, state.email, state.password)
    await studentLogin(pageB, state.email, state.password)

    await pageA.goto('/my-courses')
    await expect(pageA).toHaveURL(/\/login/, { timeout: 20_000 })

    const signedOutCopy = pageA.getByText(/signed out|another device/i)
    const onLogin = pageA.getByRole('heading', { name: /sign in to q bench/i })
    const sawMessage =
      (await signedOutCopy.isVisible({ timeout: 2_000 }).catch(() => false)) ||
      (await onLogin.isVisible({ timeout: 2_000 }).catch(() => false))
    expect(sawMessage).toBe(true)

    await contextA.close()
    await contextB.close()
  })

  test('J5 admin revokes while student watches; module locks within 2s', async ({ browser }, testInfo) => {
    const state = journeyState(testInfo)
    test.skip(!state.email || !state.password, 'J3 did not complete student setup')

    const studentContext = await browser.newContext()
    const studentPage = await studentContext.newPage()
    await studentLogin(studentPage, state.email, state.password)
    await studentPage.goto(QBENCH)
    await expect(studentPage.getByText('Modules are locked')).not.toBeVisible({ timeout: 15_000 })
    const moduleLink = studentPage.getByRole('link', { name: /module|continue|open/i }).first()
    if (await moduleLink.isVisible().catch(() => false)) {
      await moduleLink.click()
    } else {
      await studentPage.goto(`${QBENCH}/modules`)
    }

    const adminContext = await browser.newContext()
    const adminPage = await adminContext.newPage()
    await adminLogin(adminPage)
    await adminPage.goto('/admin/students')
    await adminPage.getByPlaceholder('Search name or email…').fill(state.email)
    await adminPage.getByRole('button', { name: 'Search' }).click()
    await adminPage.locator('table tbody tr').first().click({ timeout: 15_000 })
    await adminPage.locator('li').filter({ hasText: /q-?bench/i }).getByRole('button', { name: 'Revoke' }).click()
    await adminContext.close()

    await expect(
      studentPage.getByText(/access to this course has ended|this module is locked|modules are locked/i),
    ).toBeVisible({ timeout: 2_000 })
    await studentContext.close()
  })
})