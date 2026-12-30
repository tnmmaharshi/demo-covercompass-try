import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function openSimulation(page) {
  // Opens the tab directly, so the Website tab does not call the real GitHub.
  await page.goto('/#control-tower')
}

async function openSample(page) {
  await openSimulation(page)
  await page.getByRole('button', { name: 'Load sample data' }).click()
}

test.describe('Agentic SDLC Control Tower (Stage 3 Preview Gate)', () => {
  test('renders KPIs, flow board, and passes accessibility scan', async ({ page }) => {
    await openSample(page)
    await expect(page.getByRole('heading', { name: 'Agentic SDLC Control Tower' })).toBeVisible()
    await expect(page.getByText('Tickets in flight')).toBeVisible()
    await expect(page.getByText('Live flow board')).toBeVisible()

    // Accessibility check (WCAG 2.1 A/AA)
    const accessibilityResults = await new AxeBuilder({ page }).analyze()
    expect(accessibilityResults.violations).toEqual([])
  })

  test('supports audited Pause all control action and ticket drawer', async ({ page }) => {
    await openSample(page)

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
    await openSample(page)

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

  test('moves work on its own, and Pause all really stops it', async ({ page }) => {
    await page.clock.install()
    await openSample(page)
    const live = page.getByRole('tab', { name: /^Live/ })
    await expect(live).toHaveText('Live (7)')

    await page.clock.runFor(8_000)
    await expect(live).toHaveText('Live (9)')

    await page.getByRole('button', { name: /Pause all/i }).click()
    await page.clock.runFor(40_000)
    await expect(live).toHaveText('Live (10)')
  })

  test('explains a denied action, approves T2, and keeps both in the audit log', async ({ page }) => {
    await openSample(page)
    await page.getByRole('button', { name: /Pause all/i }).click()
    const board = page.locator('.ct-board-grid')
    const drawer = page.getByRole('dialog')

    await board.getByRole('button', { name: /PAY-405/ }).click()
    await drawer.getByRole('button', { name: 'Advance stage' }).click()
    await expect(drawer.getByRole('status')).toContainText(/Denied/)
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(board.getByRole('button', { name: /PAY-405/ })).toBeFocused()

    await board.getByRole('button', { name: /PAY-422/ }).click()
    await drawer.getByRole('button', { name: /Approve/ }).click()
    await expect(drawer.getByRole('status')).toContainText(/promoted to Deploy/)
    const scan = await new AxeBuilder({ page }).analyze()
    expect(scan.violations).toEqual([])

    await page.reload()
    await expect(page.getByText('Autonomy PAUSED')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Audit log (3)' })).toBeVisible()

    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Clear board' }).click()
    await expect(page.getByText('Create an issue and the agents do the rest')).toBeVisible()
    await expect(page.getByText('Autonomy ON')).toBeVisible()
  })

  test('applies filters and the time range to the panels they describe', async ({ page }) => {
    await openSample(page)
    const spend = page.locator('.ct-spend-panel')
    await expect(spend).toContainText('$1,416')
    await page.getByLabel('Time range filter').selectOption('Last 7 days')
    await expect(spend).toContainText('$347')

    await page.getByLabel('Project filter').selectOption('Checkout')
    await expect(page.locator('.ct-board-grid')).not.toContainText('PAY-')
    await expect(page.locator('.ct-alert-list')).not.toContainText('PAY-')
    await expect(page.getByText(/cover all projects/)).toBeVisible()
  })

  test('has no accessibility violations on the other views', async ({ page }) => {
    await openSample(page)
    for (const name of ['Pipeline & Gates', 'Agents & Security']) {
      await page.getByRole('tab', { name }).click()
      const scan = await new AxeBuilder({ page }).analyze()
      expect(scan.violations, name).toEqual([])
    }
  })

  test('takes a new issue from creation to done with no further clicks', async ({ page }) => {
    await page.clock.install()
    await openSimulation(page)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.getByRole('button', { name: '+ New issue' }).click()
    const form = page.getByRole('dialog', { name: 'New issue' })
    await form.getByRole('button', { name: 'Create and start agents' }).click()
    await expect(form).toBeVisible() // a title is required
    await form.getByLabel(/What do you want done/).fill('Add a dark mode switch')
    await form.getByLabel(/Details/).fill('The switch is in the header')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await form.getByRole('button', { name: 'Create and start agents' }).click()

    const drawer = page.getByRole('dialog', { name: 'Add a dark mode switch' })
    await expect(drawer.locator('.ct-journey .is-working')).toContainText('Refiner')
    await page.clock.runFor(12_000)
    await expect(drawer.locator('.ct-journey .is-working')).toContainText('Test author')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.clock.runFor(60_000)
    await expect(drawer.locator('.ct-journey .is-done')).toHaveCount(10)

    await page.keyboard.press('Escape')
    await expect(page.getByRole('heading', { name: 'Done (1)' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Done (1)' })).toBeVisible()
  })
})
