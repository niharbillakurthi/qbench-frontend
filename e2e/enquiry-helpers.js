/** @param {import('@playwright/test').Page} page */
export async function fillEnquiryForm(page, { fullName, email, message = '' } = {}) {
  const unique = Date.now()
  const name = fullName ?? `E2E Visitor ${unique}`
  const addr = email ?? `e2e-visitor-${unique}@example.test`

  await page.getByLabel('Full name').fill(name)
  await page.getByLabel('Email', { exact: true }).fill(addr)
  await page.getByLabel('Phone number').fill('+91 90000 00000')
  if (message) {
    await page.getByPlaceholder(/lab, cohort, or timeline/).fill(message)
  }
  await page.getByRole('checkbox', { name: /agree to be contacted/i }).check()
  await page.getByRole('button', { name: 'Submit request' }).click()

  return { fullName: name, email: addr }
}