import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildTasks, createGitHub, readAiState, summarizeChecks } from '../../src/lib/github.js'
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
  it('passes only when every required check passed', () => {
    assert.equal(summarizeChecks([run('A'), run('B', 'skipped')], ['A', 'B']).state, 'passed')
    assert.equal(summarizeChecks([run('A')], ['A', 'B']).state, 'missing')
    assert.equal(summarizeChecks([run('A'), run('B', null)], ['A', 'B']).state, 'running')
    assert.equal(summarizeChecks([run('A', null), run('B', 'failure')], ['A', 'B']).state, 'failed')
    assert.equal(summarizeChecks([], []).state, 'missing')
  })

  it('uses the newest run and always requires the folder check for AI branches', () => {
    assert.equal(summarizeChecks([run('A', 'failure', 1), run('A', 'success', 2)], ['A']).state, 'passed')
    assert.equal(summarizeChecks([run('A')], ['A'], 'agent/feat/issue-1-1').state, 'missing')
    assert.equal(summarizeChecks([run('A'), run('Agent Changes Only the Website', 'failure')], ['A'], 'agent/feat/x').state, 'failed')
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
      pullData: [{ pull: open, checks: summarizeChecks([], ['A']), comments: [] }],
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
      'GET /commits/abc/check-runs?per_page=100': { check_runs: [run('A')] },
      'GET /rules/branches/main': [{ type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'A' }] } }],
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
      [{ 'GET /commits/abc/check-runs?per_page=100': { check_runs: [run('A', 'failure')] } }, /checks/],
      [{ 'GET /commits/abc/check-runs?per_page=100': { check_runs: [] } }, /checks/],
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

  it('reads check results without the token when the token may not, but never writes that way', async () => {
    const forbidden = Response.json({ message: 'Resource not accessible' }, { status: 403 })
    const { api, calls } = setup({ 'GET /pulls/7': forbidden, 'PATCH /pulls/7': forbidden })
    await assert.rejects(api.publish(7, 'abc'))
    assert.deepEqual(calls.map((call) => call.auth), ['Bearer t', undefined])
    calls.length = 0
    await assert.rejects(api.closePull(7), /not allowed/)
    assert.equal(calls.length, 1)
  })

  it('explains a rejected token and the request limit', async () => {
    const reject = (status, headers) => setup({ 'PATCH /pulls/7': Response.json({ message: 'x' }, { status, headers }) }).api.closePull(7)
    await assert.rejects(reject(401), /Connect again/)
    await assert.rejects(reject(403, { 'x-ratelimit-remaining': '0' }), /60 requests/)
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
