import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'
import { LIVE_STAGES, WORKERS, buildLiveBoard } from '../../src/lib/liveBoard.js'

const now = Date.parse('2026-01-02T12:00:00Z')
const task = (number, status) => ({ key: `issue-${number}`, number, title: `Task ${number}`, status, isWebsite: true })
const run = (id, file, conclusion, extra) => ({
  id, path: `.github/workflows/${file}`, conclusion, status: conclusion ? 'completed' : 'in_progress', event: 'push', head_branch: 'main',
  display_title: 'Work', html_url: `run/${id}`, run_started_at: '2026-01-02T10:00:00Z', updated_at: '2026-01-02T10:05:00Z', ...extra,
})
const pull = (number, ref, extra) => ({ number, title: `PR ${number}`, head: { ref }, user: { login: 'someone' }, created_at: '2026-01-01T10:00:00Z', ...extra })
const build = (data) => buildLiveBoard({ active: [], published: [], issues: [], pulls: [], runs: [], ...data }, now)
const kpi = (board, label) => board.kpis.find((card) => card.label === label)

describe('live board', () => {
  it('is empty, not made up, when nothing has happened', () => {
    const board = build()
    assert.deepEqual(board.columns.map((column) => column.tasks), LIVE_STAGES.map(() => []))
    assert.deepEqual([board.events, board.attention], [[], []])
    assert.ok(board.workers.every((worker) => worker.label === 'No runs yet'))
    assert.deepEqual(board.kpis.map((card) => card.value), ['0', '0', '–', '–', '0', '–', '0'])
  })

  it('puts every task status in one column and lists what needs a person', () => {
    const statuses = ['not-started', 'working', 'built', 'needs-checks', 'checking', 'ready', 'question', 'failed', 'checks-failed']
    const board = build({ active: statuses.map((status, index) => task(index + 1, status)), published: [task(20)] })
    const columns = Object.fromEntries(board.columns.map((column) => [column.id, column.tasks.map((item) => item.number)]))
    assert.deepEqual(columns, { new: [1], build: [2], preview: [3], checks: [4, 5], ready: [6], published: [20], blocked: [7, 8, 9] })
    assert.deepEqual(board.attention.map((item) => item.key), ['issue-1', 'issue-3', 'issue-4', 'issue-6', 'issue-7', 'issue-8', 'issue-9'])
    assert.equal(kpi(board, 'Open tasks').sub, '2 moving on their own')
  })

  it('shows the newest real result of each worker and ignores runs that did nothing', () => {
    const board = build({
      runs: [
        run(5, 'ai-coder.yml', 'skipped'),
        run(4, 'ai-coder.yml', 'failure'),
        run(3, 'ai-coder.yml', 'success'),
        run(2, 'pr-checks.yml', null),
        run(6, 'policy-check.yml', 'action_required'),
        run(1, 'old-workflow.yml', 'failure'),
      ],
    })
    const worker = (file) => board.workers.find((item) => item.file === file)
    assert.deepEqual([worker('ai-coder.yml').label, worker('ai-coder.yml').url], ['Failed', 'run/4'])
    assert.equal(worker('pr-checks.yml').label, 'Working')
    assert.equal(worker('policy-check.yml').label, 'Needs approval')
    assert.deepEqual([kpi(board, 'AI success rate').value, kpi(board, 'AI success rate').sub], ['50%', '1 of 2 AI runs'])
    assert.equal(board.events.length, 4)
  })

  it('orders activity by time, links runs to their pull request, and measures merges', () => {
    const board = build({
      issues: [{ number: 5, title: 'Form', created_at: '2026-01-02T11:00:00Z', user: { login: 'owner' } }],
      pulls: [
        pull(7, 'agent/feat/issue-5-9', { merged_at: '2026-01-01T12:00:00Z', closed_at: '2026-01-01T12:00:00Z' }),
        pull(8, 'fix', { closed_at: '2026-01-01T13:00:00Z' }),
      ],
      runs: [run(1, 'pr-checks.yml', 'success', { event: 'pull_request', head_branch: 'agent/feat/issue-5-9' })],
    })
    assert.deepEqual(board.events.map((event) => event.id), ['issue-5', 'run-1', 'closed-8', 'merged-7', 'opened-7', 'opened-8'])
    assert.equal(board.events[1].ticketId, '#7')
    assert.deepEqual([kpi(board, 'AI changes published').value, kpi(board, 'Time to merge').value], ['1', '2.0 h'])
  })

  it('names only workflows that exist', () => {
    for (const { file } of WORKERS) assert.ok(fs.existsSync(new URL(`../../.github/workflows/${file}`, import.meta.url)), file)
  })
})
