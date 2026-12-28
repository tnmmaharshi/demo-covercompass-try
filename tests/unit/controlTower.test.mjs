import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  applyTicketControlAction,
  computeInFlightSummary,
  filterTickets,
  formatCurrency,
  formatLoopLabel,
  formatTokens,
  getBudgetRatio,
  groupTicketsByStage,
} from '../../src/lib/controlTower.js'
import { INITIAL_TICKETS } from '../../src/data/mockData.js'

describe('controlTower helpers', () => {
  it('filters tickets by project and team', () => {
    const payments = filterTickets(INITIAL_TICKETS, { project: 'Payments', team: 'All' })
    assert.ok(payments.length > 0)
    assert.ok(payments.every((t) => t.project === 'Payments'))

    const all = filterTickets(INITIAL_TICKETS, { project: 'All', team: 'All' })
    assert.equal(all.length, INITIAL_TICKETS.length)
  })

  it('groups sample tickets into Slide 1 stage counts (23 in flight + 1 blocked)', () => {
    const grouped = groupTicketsByStage(INITIAL_TICKETS)
    assert.equal(grouped.refine.length, 4)
    assert.equal(grouped.plan.length, 3)
    assert.equal(grouped.build.length, 7)
    assert.equal(grouped.gates.length, 5)
    assert.equal(grouped.approval.length, 2)
    assert.equal(grouped.deploy.length, 2)
    assert.equal(grouped.blocked.length, 1)

    const summary = computeInFlightSummary(INITIAL_TICKETS)
    assert.equal(summary.total, 24)
    assert.equal(summary.inFlight, 23)
    assert.equal(summary.building, 7)
    assert.equal(summary.inGates, 5)
    assert.equal(summary.blocked, 1)
  })

  it('formats loop counters, tokens, and currency', () => {
    const ciTicket = INITIAL_TICKETS.find((t) => t.id === 'PAY-427')
    assert.equal(formatLoopLabel(ciTicket), 'CI 3/8')
    assert.equal(getBudgetRatio(ciTicket), 3 / 8)
    assert.equal(formatTokens(130_000_000), '130 M')
    assert.equal(formatCurrency(11.8), '$11.80')
    assert.equal(formatCurrency(1416), '$1,416')
  })

  it('blocks advancing an unapproved Tier 2 ticket to deploy', () => {
    const t2 = {
      id: 'PAY-422',
      stage: 'approval',
      tier: 'T2',
      humanApproved: false,
      loopsUsed: 2,
      loopBudget: 5,
    }
    const blocked = applyTicketControlAction(t2, 'advance')
    assert.equal(blocked.changed, false)
    assert.match(blocked.summary, /Tier 2 requires human approval/i)

    const approved = applyTicketControlAction(t2, 'approve')
    assert.equal(approved.changed, true)
    assert.equal(approved.ticket.stage, 'deploy')
    assert.equal(approved.ticket.humanApproved, true)
  })

  it('retries blocked ticket and expands exhausted loop budget', () => {
    const blocked = INITIAL_TICKETS.find((t) => t.id === 'PAY-398')
    const result = applyTicketControlAction(blocked, 'retry')
    assert.equal(result.changed, true)
    assert.equal(result.ticket.stage, 'gates')
    assert.equal(result.ticket.paused, false)
    assert.equal(result.ticket.loopBudget, 5)
  })
})
