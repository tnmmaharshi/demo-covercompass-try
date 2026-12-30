import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'
import { REQUIRED_CHECKS, buildTasks, createGitHub, readAiState, summarizeChecks } from '../../src/lib/github.js'
import { readToken, saveToken } from '../../src/lib/tokenStore.js'

const now = Date.parse('2026-01-01T12:00:00Z')
const at = '2026-01-01T11:58:00Z'
const bot = (body, created_at = at) => ({ user: { login: 'github-actions[bot]' }, body, created_at })
const person = (body, created_at = at) => ({ user: { login: 'someone' }, body, created_at })
const done = (branch) => bot(`**Done.** Added a form.\n\nChanged: \`website/index.html\`\n\n### [Create the pull request](https://github.com/o/r/compare/main...${branch}?expand=1)`)
const run = (name, conclusion = 'success', id = 1) => ({ id, name, conclusion, status: conclusion ? 'completed' : 'in_progress' })

describe('AI state from a conversation', () => {
  const opening = { body: '/ai\n\nAdd a form', created_at: at }
  const state = (comments, time = now) => readAiState(opening, comments, time)

  it('follows the AI from start to finish', () => {
    assert.equal(readAiState({ body: 'Just a note', created_at: at }, [person('Thanks')], now), null)
    assert.equal(state([]).state, 'working')
    assert.equal(state([bot('Working on it. This can take')]).state, 'working')
    const finished = state([done('agent/feat/issue-5-9')])
    assert.deepEqual([finished.state, finished.text, finished.branch], ['done', 'Added a form.', 'agent/feat/issue-5-9'])
    assert.equal(state([done('agent/feat/issue-5-9'), person('/ai make it blue')]).state, 'working')
  })

  it('shows problems and questions in the AI\'s words', () => {
    const failed = state([bot('**This did not work.** No free model answered.\n\nTo try again, comment `/ai`')])
    assert.deepEqual([failed.state, failed.text], ['failed', 'No free model answered.'])
    const question = state([bot('**I need more information:** Which page?\n\nAnswer in a new comment')])
    assert.deepEqual([question.state, question.text], ['question', 'Which page?'])
  })

  it('does not wait forever', () => {
    assert.equal(state([], now + 60 * 60_000).state, 'failed')
    assert.equal(state([bot('Working on it.')], now + 20 * 60_000).state, 'working')
    assert.equal(state([bot('Working on it.')], now + 60 * 60_000).state, 'failed')
  })
})

describe('check summary', () => {
  const all = (names, change = {}) => names.map((name) => run(name, name in change ? change[name] : 'success'))
  const [first, second] = REQUIRED_CHECKS

  it('passes only when every required check passed', () => {
    const state = (runs) => summarizeChecks(runs).state
    assert.equal(state(all(REQUIRED_CHECKS, { [first]: 'skipped' })), 'passed')
    assert.equal(state(all(REQUIRED_CHECKS.slice(1))), 'missing')
    assert.equal(state(all(REQUIRED_CHECKS, { [first]: null })), 'running')
    assert.equal(state(all(REQUIRED_CHECKS, { [first]: null, [second]: 'failure' })), 'failed')
    assert.equal(state([]), 'missing')
  })

  it('uses the newest run, and also requires the folder check and preview for AI branches', () => {
    assert.equal(summarizeChecks([run(first, 'failure', 0), ...all(REQUIRED_CHECKS)]).state, 'passed')
    assert.equal(summarizeChecks(all(REQUIRED_CHECKS), 'agent/feat/issue-1-1').state, 'missing')
    const ai = [...REQUIRED_CHECKS, 'Agent Changes Only the Website', 'Website Preview']
    assert.equal(summarizeChecks(all(ai), 'agent/feat/x').state, 'passed')
    assert.equal(summarizeChecks(all(ai, { 'Agent Changes Only the Website': 'failure' }), 'agent/feat/x').state, 'failed')
  })

  it('requires checks that exist in the workflows', () => {
    const folder = new URL('../../.github/workflows/', import.meta.url)
    const workflows = fs.readdirSync(folder).map((file) => fs.readFileSync(new URL(file, folder), 'utf8')).join('\n')
    for (const name of [...REQUIRED_CHECKS, 'Agent Changes Only the Website', 'Website Preview']) assert.ok(workflows.includes(name), name)
  })
})

describe('task list', () => {
  const pull = (number, ref, extra) => ({ number, title: `PR ${number}`, html_url: 'u', updated_at: at, state: 'open', head: { ref, sha: `sha${number}` }, ...extra })
  const issue = (number, body = '/ai\n\nx') => ({ number, title: `Issue ${number}`, html_url: 'u', updated_at: at, created_at: at, body })

  it('shows each piece of work once', () => {
    const open = pull(7, 'agent/feat/issue-5-9')
    const { active, published } = buildTasks({
      now,
      pulls: [open, pull(3, 'agent/feat/issue-1-1', { state: 'closed', merged_at: at }), pull(2, 'agent/release/x', { state: 'closed', merged_at: at })],
      pullData: [{ pull: open, checks: summarizeChecks([]), comments: [] }],
      issueData: [
        { issue: issue(5), comments: [done('agent/feat/issue-5-9')] },
        { issue: issue(6), comments: [done('agent/feat/issue-6-1')] },
        { issue: issue(8, 'A note'), comments: [] },
      ],
    })
    assert.deepEqual(active.map((task) => [task.key, task.status]), [['pr-7', 'needs-checks'], ['issue-6', 'built'], ['issue-8', 'not-started']])
    assert.deepEqual(published.map((task) => task.number), [3])
  })
})

describe('GitHub client', () => {
  const setup = (overrides = {}) => {
    const calls = []
    const routes = {
      'GET /pulls/7': { state: 'open', mergeable: true, head: { sha: 'abc', ref: 'fix' } },
      'GET /actions/runs?head_sha=abc&event=pull_request&per_page=50': { workflow_runs: [{ id: 1, workflow_id: 9, run_attempt: 1, status: 'completed' }, { id: 2, workflow_id: 9, run_attempt: 1, status: 'completed' }] },
      'GET /actions/runs/1/jobs?per_page=100': { jobs: REQUIRED_CHECKS.map((name) => run(name, 'failure')) },
      'GET /actions/runs/2/jobs?per_page=100': { jobs: REQUIRED_CHECKS.map((name) => run(name)) },
      'GET /compare/main...abc': { behind_by: 0 },
      'PUT /pulls/7/merge': { merged: true },
      ...overrides,
    }
    const fetch = async (url, { method, headers, body }) => {
      const key = `${method} ${url.split('demo-covercompass-try')[1]}`
      calls.push({ key, auth: headers.authorization, body: body && JSON.parse(body) })
      const answer = routes[key] ?? {}
      return answer instanceof Response ? answer.clone() : Response.json(answer)
    }
    return { calls, api: createGitHub({ token: 't', fetch }) }
  }
  const merged = (calls) => calls.some((call) => call.key.endsWith('/merge'))

  it('publishes exactly the commit that was reviewed', async () => {
    const { api, calls } = setup()
    await api.publish(7, 'abc')
    assert.deepEqual(calls.at(-1).body, { sha: 'abc', merge_method: 'squash' })
  })

  it('never publishes unchecked, outdated or changed work, even for an owner', async () => {
    const cases = [
      [{ 'GET /actions/runs/2/jobs?per_page=100': { jobs: REQUIRED_CHECKS.map((name) => run(name, 'failure')) } }, /checks/],
      [{ 'GET /actions/runs?head_sha=abc&event=pull_request&per_page=50': { workflow_runs: [] } }, /checks/],
      [{ 'GET /compare/main...abc': { behind_by: 2 } }, /Update/],
      [{ 'GET /pulls/7': { state: 'open', mergeable: false, head: { sha: 'abc', ref: 'fix' } } }, /conflicts/],
      [{ 'GET /pulls/7': { state: 'open', head: { sha: 'new', ref: 'fix' } } }, /updated after/],
      [{ 'GET /pulls/7': { state: 'closed', head: { sha: 'abc', ref: 'fix' } } }, /already closed/],
    ]
    for (const [override, error] of cases) {
      const { api, calls } = setup(override)
      await assert.rejects(api.publish(7, 'abc'), error)
      assert.equal(merged(calls), false)
    }
  })

  it('starts the AI with /ai on the first line', async () => {
    const { api, calls } = setup()
    await api.startTask({ title: ' Form ', details: '' })
    await api.askAi(7, ' make it blue ')
    assert.deepEqual(calls.map((call) => call.body), [{ title: 'Form', body: '/ai\n\nForm' }, { body: '/ai make it blue' }])
  })

  it('reads the jobs of a finished run only once', async () => {
    const { api, calls } = setup()
    await api.publish(7, 'abc')
    await api.publish(7, 'abc')
    assert.equal(calls.filter((call) => call.key.includes('/jobs')).length, 1)
  })

  it('explains a rejected token and the request limit', async () => {
    const reject = (status, headers) => setup({ 'PATCH /pulls/7': Response.json({ message: 'x' }, { status, headers }) }).api.closePull(7)
    await assert.rejects(reject(401), /Connect again/)
    await assert.rejects(reject(403), /not allowed/)
    await assert.rejects(reject(404), /cannot see the repository/)
    await assert.rejects(reject(403, { 'x-ratelimit-remaining': '0' }), /too many requests/)
  })
})

describe('token storage', () => {
  it('forgets the token with the tab unless asked to remember it', () => {
    const store = () => {
      const map = new Map()
      return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: (key) => map.delete(key) }
    }
    const [tab, computer] = [store(), store()]
    saveToken('one', false, [tab, computer])
    assert.equal(readToken([store(), computer]), '')
    saveToken('two', true, [tab, computer])
    assert.equal(readToken([store(), computer]), 'two')
    assert.equal(readToken([tab, store()]), '')
    assert.equal(readToken([]), '')
  })
})
