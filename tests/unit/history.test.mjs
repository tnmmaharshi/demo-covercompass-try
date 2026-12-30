import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createGitHub } from '../../src/lib/github.js'
import { buildHistory, buildTimeline } from '../../src/lib/history.js'

const day = (n) => `2026-01-0${n}T10:00:00Z`
const issue = (number, state, extra) => ({ number, state, title: `Task ${number}`, html_url: 'u', body: '/ai\n\nAdd a form', user: { login: 'owner' }, created_at: day(1), closed_at: state === 'closed' ? day(3) : null, ...extra })
const pull = (number, ref, state, merged_at = null) => ({ number, state, merged_at, title: `PR ${number}`, html_url: 'u', body: '', head: { ref }, created_at: day(2), closed_at: state === 'closed' ? (merged_at ?? day(4)) : null })

describe('history', () => {
  it('keeps a published task with its request and every attempt', () => {
    const [entry, ...rest] = buildHistory({
      issues: [issue(5, 'closed'), { ...issue(7, 'closed'), pull_request: {} }],
      pulls: [pull(8, 'agent/feat/issue-5-2', 'closed', day(5)), pull(7, 'agent/feat/issue-5-1', 'closed')],
    })
    assert.equal(rest.length, 0)
    assert.deepEqual([entry.key, entry.title, entry.request, entry.outcome, entry.endedAt], ['issue-5', 'Task 5', 'Add a form', 'published', day(5)])
    assert.deepEqual(entry.pulls.map((item) => item.number), [7, 8])
  })

  it('leaves out work that is still open, and keeps discarded and closed work', () => {
    const data = {
      issues: [issue(1, 'open'), issue(2, 'open'), issue(3, 'open'), issue(4, 'closed')],
      pulls: [
        pull(10, 'agent/feat/issue-2-1', 'open'),
        pull(11, 'agent/feat/issue-3-1', 'closed'),
        pull(12, 'fix/code', 'closed', day(6)),
      ],
    }
    assert.deepEqual(buildHistory(data).map((entry) => [entry.key, entry.outcome, entry.isWebsite]), [
      ['pr-12', 'published', false],
      ['issue-3', 'discarded', true],
      ['issue-4', 'closed', true],
    ])
    // The AI is working on a discarded task again.
    assert.ok(!buildHistory(data, new Set(['issue-3'])).some((entry) => entry.key === 'issue-3'))
  })

  it('tells the story in order, without other bots', () => {
    const [entry] = buildHistory({ issues: [issue(5, 'closed')], pulls: [pull(7, 'agent/feat/issue-5-1', 'closed', day(5))] })
    const comment = (login, body, created_at) => ({ user: { login }, body, created_at })
    const steps = buildTimeline(entry, [
      comment('owner', '/ai make it blue', day(3)),
      comment('netlify[bot]', 'Deploy failed', day(3)),
      comment('github-actions[bot]', '**Done.** Added a form.\n\nChanged: x', day(1)),
      comment('github-actions[bot]', 'Working on it.', day(4)),
    ])
    assert.deepEqual(steps.map((step) => `${step.who}: ${step.text}`), [
      'owner: Created the task.',
      'AI coder: Added a form.',
      'GitHub: Pull request #7 was opened.',
      'owner: Asked the AI: make it blue',
      'AI coder: The AI stopped without an answer.',
      'GitHub: Pull request #7 was published.',
    ])
  })

  it('reads every page of the records', async () => {
    const fetch = async (url) => Response.json(url.includes('/pulls') ? [] : Array.from({ length: url.endsWith('&page=1') ? 100 : 3 }, () => ({})))
    assert.equal((await createGitHub({ token: 't', fetch }).loadHistory()).issues.length, 103)
  })
})
