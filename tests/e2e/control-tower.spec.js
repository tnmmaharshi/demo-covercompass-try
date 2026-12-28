import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('Agentic SDLC Control Tower (Stage 3 Preview Gate)', () => {
  test('renders KPIs, flow board, and passes accessibility scan', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Agentic SDLC Control Tower' })).toBeVisible()
    await expect(page.getByText('Tickets in flight')).toBeVisible()
    await expect(page.getByText('Live flow board')).toBeVisible()

    // Accessibility check (WCAG 2.1 A/AA)
    const accessibilityResults = await new AxeBuilder({ page }).analyze()
    expect(accessibilityResults.violations).toEqual([])
  })

  test('supports audited Pause all control action and ticket drawer', async ({ page }) => {
    await page.goto('/')

    await page.getByRole('button', { name: /Pause all/i }).click()
    await expect(page.getByText(/Autonomy PAUSED/i)).toBeVisible()

    await page.getByRole('tab', { name: /Audit log/i }).click()
    await expect(page.getByText(/Global kill switch engaged/i)).toBeVisible()

    await page.locator('.ct-board-grid').getByRole('button', { name: /PAY-422/i }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('button', { name: /Approve \(T2\)/i })).toBeVisible()
  })

  test('navigates between Control Tower, Pipeline & Gates, and Agents & Security', async ({
    page,
  }) => {
    await page.goto('/')

    await page.getByRole('tab', { name: /Pipeline & Gates/i }).click()
    await expect(page.getByText(/Five stages of checks/i)).toBeVisible()

    await page.getByRole('tab', { name: /Agents & Security/i }).click()
    await expect(page.getByText(/Six layers, one governance rail/i)).toBeVisible()
    await expect(page.getByText(/A specialised agent for every job/i)).toBeVisible()

    await expect(page).toHaveScreenshot('agents-and-security.png', {
      fullPage: false,
      maxDiffPixelRatio: 0.03,
    })
  })
})
