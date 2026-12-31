import fs from 'node:fs'
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const pages = fs.readdirSync('website').filter((file) => file.endsWith('.html'))

for (const file of pages) {
  test(`website ${file} is accessible and fits a phone`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(`/${file}`)

    const width = await page.locator('html').evaluate((html) => html.scrollWidth)
    expect(width).toBeLessThanOrEqual(360)

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
    expect(errors).toEqual([])
  })
}

test('website navigation opens every page and marks the current one', async ({ page }) => {
  await page.goto('/')
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link')
  const count = await links.count()
  expect(count).toBeGreaterThan(1)
  for (let i = 0; i < count; i++) {
    await links.nth(i).click()
    await expect(links.nth(i)).toHaveAttribute('aria-current', 'page')
  }
})

test('website compass shows the chosen policy, also with the keyboard', async ({ page }) => {
  await page.goto('/')
  const heading = (name) => page.getByRole('heading', { name: `${name} insurance` })
  await expect(heading('Health')).toBeVisible()
  await page.getByRole('radio', { name: 'Car' }).check()
  await expect(heading('Car')).toBeVisible()
  await expect(heading('Health')).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await expect(heading('Travel')).toBeVisible()
  await page.getByRole('link', { name: 'See what travel insurance covers' }).click()
  await expect(page).toHaveURL(/policies.*#travel$/)
})

test('website contact form says that the demo sends nothing', async ({ page }) => {
  await page.goto('/contact.html')
  await page.getByLabel('Name').fill('A visitor')
  await page.getByLabel('Phone number').fill('123')
  await page.getByLabel('Email').fill('visitor@example.com')
  await page.getByLabel('Message').fill('Hello')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByRole('status')).toContainText('it was not sent')
})
