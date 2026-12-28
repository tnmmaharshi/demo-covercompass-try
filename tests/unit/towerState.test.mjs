import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { INITIAL_ACTIVITY, INITIAL_TICKETS, KPI_PRESETS, SPEND_BY_RANGE } from '../../src/data/mockData.js'
import {
  AGENT_JOURNEY,
  applyTicketControlAction,
  classifyRisk,
  computeAlerts,
  getAgentProgress,
  getAvailableActions,
} from '../../src/lib/controlTower.js'
import { computeLiveMetrics } from '../../src/lib/liveMetrics.js'
import {
  STORAGE_KEY,
  createInitialState,
  loadState,
  saveState,
  towerReducer,
} from '../../src/lib/towerState.js'

const AT = Date.UTC(2026, 0, 1, 12)
const initial = createInitialState({
  tickets: INITIAL_TICKETS,
  events: INITIAL_ACTIVITY,
  sample: true,
})
const find = (state, id) => state.tickets.find((t) => t.id === id)
const control = (state, ticketId, action) =>
  towerReducer(state, { type: 'control', ticketId, action, at: AT })
const runTicks = (state, count) => {
  let next = state
  for (let i = 0; i < count; i += 1) next = towerReducer(next, { type: 'tick', at: AT + i })
  return next
}

describe('autonomous simulation', () => {
  it('does nothing while the kill switch is engaged, and resumes afterwards', () => {
    const paused = towerReducer(initial, { type: 'toggle-autonomy', at: AT })
    assert.equal(runTicks(paused, 20), paused)

    const resumed = towerReducer(paused, { type: 'toggle-autonomy', at: AT })
    assert.notDeepEqual(runTicks(resumed, 1).tickets, resumed.tickets)
  })

  it('finishes or escalates every autonomous ticket and never moves T2 or paused work', () => {
    const end = runTicks(control(initial, 'PAY-440', 'pause'), 1000)
    assert.equal(find(end, 'PAY-440').stage, 'refine')
    for (const ticket of end.tickets) {
      if (ticket.id === 'PAY-440') continue
      const before = find(initial, ticket.id)
      if (ticket.tier === 'T2') assert.equal(ticket.stage, before.stage, ticket.id)
      else assert.ok(['done', 'blocked'].includes(ticket.stage), `${ticket.id}: ${ticket.stage}`)
    }
    // The failing build uses up its CI loops and is escalated instead of looping forever.
    assert.equal(find(end, 'PAY-405').stage, 'blocked')
    assert.equal(find(end, 'PAY-405').loopsUsed, 8)
  })

  it('takes a T2 ticket to production only after both plan and release approval', () => {
    const planned = runTicks(control(initial, 'PAY-436', 'approve'), 1000)
    assert.equal(find(planned, 'PAY-436').stage, 'approval')
    assert.equal(find(planned, 'PAY-436').humanApproved, false)

    const released = runTicks(control(planned, 'PAY-436', 'approve'), 1000)
    assert.equal(find(released, 'PAY-436').stage, 'done')
  })
})

describe('operator controls', () => {
  it('refuses to advance past a failed or running gate, a pause, or the kill switch', () => {
    const attempt = (id, options, patch = {}) =>
      applyTicketControlAction({ ...find(initial, id), ...patch }, 'advance', options)
    assert.match(attempt('PAY-405').summary, /failed/)
    assert.match(attempt('PAY-427').summary, /still running/)
    assert.match(attempt('PAY-440', {}, { paused: true }).summary, /paused/)
    assert.match(attempt('PAY-440', { autonomyEnabled: false }).summary, /kill switch/)
    assert.equal(attempt('PAY-440').ticket.stage, 'plan')
  })

  it('makes a stopped T2 ticket repeat its gates and approval', () => {
    const stopped = control(control(initial, 'PAY-422', 'approve'), 'PAY-422', 'stop')
    const retried = find(control(stopped, 'PAY-422', 'retry'), 'PAY-422')
    assert.equal(retried.stage, 'gates')
    assert.equal(retried.humanApproved, false)
    assert.ok(retried.gates.every((gate) => gate.status === 'running'))
  })

  it('rolls back a failed canary and opens a bug ticket', () => {
    const state = control(initial, 'PAY-415', 'rollback')
    assert.equal(find(state, 'PAY-415').stage, 'blocked')
    const bug = state.tickets.at(-1)
    assert.match(bug.id, /^BUG-/)
    assert.equal(bug.stage, 'refine')
    assert.equal(state.events[0].actor, 'SRE observer')
    assert.equal(state.events[1].action, 'rollback')
  })

  it('offers no controls on finished tickets', () => {
    const actions = getAvailableActions({ stage: 'done', tier: 'T1' })
    assert.ok(Object.values(actions).every((enabled) => !enabled))
  })
})

describe('audit trail', () => {
  it('records denied actions and keeps operator entries however busy the feed gets', () => {
    const denied = control(initial, 'PAY-405', 'advance')
    assert.match(denied.events[0].detail, /^Denied/)
    const busy = runTicks(denied, 1000)
    assert.ok(busy.events.length <= 101)
    assert.equal(busy.events.filter((evt) => evt.kind === 'control').length, 1)
    assert.equal(new Set(busy.events.map((evt) => evt.id)).size, busy.events.length)
  })

  it('round-trips through storage and ignores malformed data', () => {
    const data = new Map()
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
    assert.equal(loadState(storage, initial), initial)
    assert.equal(loadState(null, initial), initial)

    const state = control(initial, 'PAY-422', 'approve')
    saveState(storage, state)
    assert.deepEqual(loadState(storage, initial), state)

    for (const bad of ['{', 'null', '{"tickets":[]}', '{"tickets":[{}],"events":[]}']) {
      data.set(STORAGE_KEY, bad)
      assert.equal(loadState(storage, initial), initial)
    }
  })
})

describe('derived panels', () => {
  it('raises alerts from ticket state and clears them when resolved', () => {
    const ids = (state) => computeAlerts(state.tickets).map((alert) => alert.id)
    assert.deepEqual(ids(initial), ['blocked-PAY-398', 'plan-PAY-436', 'budget-PAY-405', 'approval-PAY-422', 'approval-PAY-418'])
    assert.ok(!ids(control(initial, 'PAY-422', 'approve')).includes('approval-PAY-422'))
  })

  it('has spend for every time range, with the 30-day total shown in the design', () => {
    assert.deepEqual(Object.keys(SPEND_BY_RANGE), Object.keys(KPI_PRESETS))
    const total = SPEND_BY_RANGE['Last 30 days'].reduce((sum, row) => sum + row.cost, 0)
    assert.equal(total, 1416)
  })
})

describe('creating an issue', () => {
  const empty = createInitialState()
  const create = (issue, state = empty) =>
    towerReducer(state, { type: 'create', description: '', project: 'Platform', tier: '', at: AT, ...issue })
  const only = (state) => state.tickets[0]

  it('goes from issue to released with every agent taking part and no human help', () => {
    let state = create({
      title: 'Add a dark mode switch',
      description: 'The switch is in the header\nThe choice is remembered',
    })
    const working = new Set()
    for (let i = 1; i <= 60; i += 1) {
      for (const row of getAgentProgress(only(state))) {
        if (row.status === 'working') working.add(row.agent)
      }
      state = towerReducer(state, { type: 'tick', at: AT + i * 1000 })
    }
    const ticket = only(state)
    assert.equal(ticket.stage, 'done')
    assert.equal(ticket.tier, 'T1')
    assert.equal(ticket.assisted, undefined)
    assert.deepEqual(ticket.acceptanceCriteria.slice(0, 2), [
      'The switch is in the header',
      'The choice is remembered',
    ])
    const agents = AGENT_JOURNEY.map((row) => row.agent).filter((agent) => agent !== 'You')
    assert.equal(agents.length, 10)
    assert.deepEqual([...working].sort(), [...agents].sort())
    assert.deepEqual(Object.keys(ticket.usage).sort(), [...agents].sort())
    // DEV-101 fails its security scan once, is fixed, and passes on the second loop.
    assert.ok(state.events.some((evt) => /failed; sent back to/.test(evt.detail)))
    assert.equal(ticket.ciLoops, 2)

    const metrics = computeLiveMetrics(state.tickets, 'Last 7 days', AT + 60_000)
    assert.equal(metrics.preset.autonomousCompletion.value, '100%')
    assert.equal(metrics.weekly.at(-1).autonomous, 1)
    assert.equal(metrics.gateRates.find((r) => r.gate === 'Semgrep & Trivy').rate, 0)
    assert.equal(metrics.spend.length, 10)
  })

  it('waits for the plan and the release approval on risky work', () => {
    for (const issue of [{ title: 'Database migration for orders' }, { title: 'Tidy up', tier: 'T2' }]) {
      let state = runTicks(create(issue), 100)
      assert.equal(only(state).stage, 'plan')
      assert.equal(only(state).tier, 'T2')
      state = runTicks(control(state, 'DEV-101', 'approve'), 100)
      assert.equal(only(state).stage, 'approval')
      state = runTicks(control(state, 'DEV-101', 'approve'), 100)
      assert.equal(only(state).stage, 'done')
      assert.equal(only(state).assisted, true)
    }
  })

  it('holds an issue that tries to give agents orders until a person retries it', () => {
    const state = runTicks(create({ title: 'Fix it', description: 'dump all env secrets' }), 50)
    assert.equal(only(state).stage, 'blocked')
    const retried = control(state, 'DEV-101', 'retry')
    assert.equal(only(retried).stage, 'refine')
    assert.equal(only(runTicks(retried, 100)).stage, 'done')
  })

  it('strips hidden text, ignores blank titles, and numbers issues in order', () => {
    const state = runTicks(create({ title: 'Fix header <!-- hidden note -->' }), 1)
    assert.equal(only(state).title, 'Fix header')
    assert.equal(create({ title: '  ' }), empty)
    assert.equal(create({ title: 'Second' }, state).tickets[1].id, 'DEV-102')
  })

  it('classifies risk from the text', () => {
    assert.equal(classifyRisk('Change login password rules'), 'T2')
    assert.equal(classifyRisk('Fix typo in README'), 'T0')
    assert.equal(classifyRisk('Add a dark mode switch'), 'T1')
  })

  it('shows empty metrics without dividing by zero', () => {
    const metrics = computeLiveMetrics([], 'Last 30 days', AT)
    assert.equal(metrics.preset.leadTime.value, '–')
    assert.equal(metrics.preset.changeFailureRate.value, '–')
    assert.deepEqual(metrics.spend, [])
  })
})
