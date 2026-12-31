import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { REQUIRED_CHECKS } from '../../src/lib/github.js'

const CHECKS = [...REQUIRED_CHECKS, 'Agent Changes Only the Website', 'Website Preview']
const BRANCH = 'agent/feat/issue-5-9'
const at = () => new Date().toISOString()
const token = `github_pat_${'a'.repeat(20)}`

/** A small stand-in for GitHub and Netlify, so no test touches the real repository. */
async function fakeGitHub(page) {
  const state = {
    calls: [],
    behind: 0,
    checks: CHECKS,
    issues: [{ number: 5, title: 'Add a form', html_url: 'https://github.com/x', updated_at: at(), created_at: at(), body: '/ai\n\nAdd a form', comments: 1 }],
    pulls: [],
    runs: [{ id: 9, path: '.github/workflows/ai-coder.yml', event: 'issues', head_branch: 'main', display_title: 'Add a form', status: 'completed', conclusion: 'success', updated_at: at(), html_url: 'https://github.com/x' }],
    comments: { 5: [{ user: { login: 'github-actions[bot]' }, created_at: at(), body: `**Done.** Added a form.\n\n[Create](https://github.com/o/r/compare/main...${BRANCH}?expand=1)` }] },
  }
  await page.route(/netlify\.app/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Site</title><main><h1>Preview page</h1></main></html>' }),
  )
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request()
    const path = request.url().split('demo-covercompass-try')[1]
    const body = request.postDataJSON()
    const reply = (json) => route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } })
    if (request.method() !== 'GET') state.calls.push([request.method(), path, body, request.headers().authorization])

    if (request.method() === 'POST' && path === '/issues') {
      const issue = { number: 6, html_url: 'https://github.com/x', updated_at: at(), created_at: at(), comments: 0, ...body }
      state.issues.push(issue)
      return reply(issue)
    }
    if (request.method() === 'POST' && path === '/pulls') {
      const pull = { number: 7, title: body.title, state: 'open', merged_at: null, mergeable: true, html_url: 'https://github.com/x', updated_at: at(), created_at: at(), head: { ref: body.head, sha: 'abc' } }
      state.pulls.push(pull)
      return reply(pull)
    }
    if (request.method() === 'POST') {
      const number = path.match(/\d+/)[0]
      state.comments[number] = [...(state.comments[number] ?? []), { user: { login: 'owner' }, created_at: at(), ...body }]
      return reply({})
    }
    if (path.endsWith('/merge')) {
      Object.assign(state.pulls[0], { state: 'closed', merged_at: at(), closed_at: at() })
      for (const issue of state.issues) Object.assign(issue, { state: 'closed', closed_at: at() })
      return reply({ merged: true })
    }
    if (request.method() !== 'GET') return reply({})
    if (path.startsWith('/issues?state=open')) return reply(state.issues.filter((issue) => issue.state !== 'closed'))
    if (path.startsWith('/issues?')) return reply(state.issues)
    if (path.startsWith('/issues/')) return reply(state.comments[path.match(/\d+/)[0]] ?? [])
    if (path.startsWith('/pulls?')) return reply(state.pulls)
    if (path.includes('/files')) return reply([{ filename: 'website/index.html', additions: 1, deletions: 1, patch: '@@ -1 +1 @@\n-old\n+new' }])
    if (path.startsWith('/pulls/')) return reply(state.pulls[0])
    if (path.startsWith('/compare/')) return reply({ behind_by: state.behind })
    if (path.startsWith('/actions/runs?per_page')) return reply({ workflow_runs: state.runs })
    if (path.startsWith('/actions/runs?')) return reply({ workflow_runs: [{ id: 1, workflow_id: 1, run_attempt: 1, status: 'completed' }] })
    return reply({ jobs: state.checks.map((name, id) => ({ id, name, status: 'completed', conclusion: 'success', html_url: 'https://github.com/x' })) })
  })
  return state
}

async function connect(page) {
  await page.getByRole('button', { name: 'Connect GitHub' }).click()
  await page.getByLabel('GitHub token').fill(token)
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
}

const expectAccessible = async (page) => {
  // website.spec.js checks the site inside the preview.
  const { violations } = await new AxeBuilder({ page }).exclude('iframe').analyze()
  expect(violations).toEqual([])
}

test('shows only the live website before GitHub is connected', async ({ page }) => {
  const github = await fakeGitHub(page)
  await page.goto('/')
  await expect(page.frameLocator('iframe[title="Live website"]').getByRole('heading', { name: 'Preview page' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Connect GitHub to start' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Add a form/ })).toHaveCount(0)
  await expectAccessible(page)

  await page.getByRole('button', { name: 'New website task' }).click()
  await expect(page.getByRole('dialog', { name: 'Connect GitHub' })).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel('GitHub token').fill('my password')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('not a GitHub token')
  expect(github.calls).toEqual([])
})

test('takes a finished task from preview to published', async ({ page }) => {
  const github = await fakeGitHub(page)
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  await connect(page)
  await page.getByRole('button', { name: /Add a form/ }).click()
  await page.getByRole('button', { name: 'Create preview' }).click()

  await expect(page.frameLocator('iframe[title="Preview of Add a form"]').getByRole('heading')).toBeVisible()
  await page.getByText('Changed files: 1').click()
  await expect(page.getByText('+new')).toBeVisible()
  await page.getByText('Checks: 8 of 8 passed').click()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Publish to website' }).click()
  await expect(page.getByText('Published. The live website updates')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recently published' })).toBeVisible()
  expect(github.calls.map(([method, path]) => `${method} ${path}`)).toEqual(['POST /pulls', 'PUT /pulls/7/merge'])
  expect(github.calls[1][3]).toBe(`Bearer ${token}`)

  // The finished task stays in the history, also after a reload.
  await page.getByRole('button', { name: 'Add a form', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: /Add a form Published/ }).click()
  await expect(page.getByText('AI coder: Added a form.')).toBeVisible()
  await expect(page.getByText('Pull request #7 was published.')).toBeVisible()
  await page.getByText('Changed files in #7: 1').click()
  await expect(page.getByText('+new')).toBeVisible()
  await expectAccessible(page)
  await page.setViewportSize({ width: 360, height: 740 })
  expect(await page.locator('html').evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(360)
})

test('starts a new task and asks for a change', async ({ page }) => {
  const github = await fakeGitHub(page)
  await page.goto('/')
  await connect(page)
  await page.getByRole('button', { name: 'New website task' }).click()
  await page.getByLabel('What should change?').fill('Blue button')
  await page.getByRole('button', { name: 'Start the AI' }).click()
  await expect(page.getByRole('heading', { name: 'Blue button' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send to the AI' })).toBeDisabled()

  await page.getByRole('button', { name: /Add a form/ }).click()
  await page.getByLabel('Ask the AI for a change').fill('Make it bigger')
  await page.getByRole('button', { name: 'Send to the AI' }).click()
  await expect(page.getByText('Sent to the AI')).toBeVisible()
  expect(github.calls.map((call) => call[2].body)).toEqual(['/ai\n\nBlue button', '/ai Make it bigger'])
})

test('blocks publishing until the change is up to date and checked', async ({ page }) => {
  const github = await fakeGitHub(page)
  github.pulls.push({ number: 7, title: 'Add a form', state: 'open', merged_at: null, mergeable: true, html_url: 'https://github.com/x', updated_at: at(), head: { ref: BRANCH, sha: 'abc' } })
  github.checks = []
  await page.goto('/')
  await connect(page)
  await page.getByRole('button', { name: /Add a form Checks not started/ }).click()
  await expect(page.getByRole('button', { name: 'Publish to website' })).toBeDisabled()
  await page.getByRole('button', { name: 'Run checks and preview' }).click()
  await expect(page.getByText('The checks and the preview are starting.')).toBeVisible()
  expect(github.calls.map((call) => call[2])).toEqual([{ state: 'closed' }, { state: 'open' }])

  github.checks = CHECKS
  github.behind = 1
  await page.reload()
  await page.getByRole('button', { name: /Add a form Ready to publish/ }).click()
  await expect(page.getByRole('button', { name: 'Update', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publish to website' })).toBeDisabled()
})

test('live board shows the same real tasks and follows a new one', async ({ page }) => {
  const github = await fakeGitHub(page)
  await page.goto('/#live-board')
  await expectAccessible(page)
  await connect(page)

  const bay = (name) => page.getByRole('region', { name })
  await expect(bay('Needs you').getByRole('button', { name: 'Create preview: Add a form' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'AI coder' }).first()).toContainText('Passed')
  await expect(page.getByLabel('Activity entries')).toContainText('finished “Add a form”')

  await page.getByRole('button', { name: 'New website task' }).click()
  await page.getByLabel('What should change?').fill('Blue button')
  await page.getByRole('button', { name: 'Start the AI' }).click()
  await expect(bay('Moving on its own').getByRole('heading', { name: 'Blue button' })).toBeVisible()

  github.comments[6] = [{ user: { login: 'github-actions[bot]' }, created_at: at(), body: '**This did not work.** No free model answered.' }]
  github.issues.find((issue) => issue.number === 6).comments = 1
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(bay('Needs you').getByRole('button', { name: 'See why: Blue button' })).toBeVisible()
  await expect(bay('Needs you').getByText('AI building, stopped here')).toBeVisible()
  await expectAccessible(page)

  await page.setViewportSize({ width: 360, height: 740 })
  expect(await page.locator('html').evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(360)

  await bay('Needs you').getByRole('button', { name: 'See why: Blue button' }).click()
  await expect(page.getByRole('tab', { name: 'Website' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('website tab fits a phone and forgets the token on disconnect', async ({ page }) => {
  await fakeGitHub(page)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await connect(page)
  await page.getByRole('button', { name: /Add a form/ }).click()
  expect(await page.locator('html').evaluate((html) => html.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole('button', { name: 'Disconnect GitHub' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Connect GitHub' })).toBeVisible()
})
