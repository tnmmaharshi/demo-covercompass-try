import { sanitizeUntrustedInput } from './inputGuard.js'
import { evaluateAgentRun } from './policyEvaluator.js'

export const STAGES = [
  { id: 'refine', label: 'Refine' },
  { id: 'plan', label: 'Plan' },
  { id: 'build', label: 'Build' },
  { id: 'gates', label: 'Gates' },
  { id: 'approval', label: 'Approval' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'blocked', label: 'Blocked' },
]

export const CANARY_WEIGHTS = [5, 25, 50, 100]

// What each agent does in each stage, in order. Every step must pass before the next starts.
const STAGE_RUNS = {
  refine: {
    loopBudget: 3,
    tokenBudget: 120_000,
    gates: [
      { name: 'Untrusted input guard', agent: 'Refiner' },
      { name: 'Acceptance criteria', agent: 'Refiner' },
    ],
  },
  plan: {
    loopBudget: 3,
    tokenBudget: 200_000,
    gates: [
      { name: 'Design note', agent: 'Architect' },
      { name: 'Risk tiering', agent: 'Architect' },
    ],
  },
  build: {
    loopBudget: 5,
    tokenBudget: 900_000,
    gates: [
      { name: 'Failing tests first', agent: 'Test author' },
      { name: 'Implementation', agent: 'Coder' },
      { name: 'Lint & unit tests', agent: 'Coder' },
    ],
  },
  gates: {
    loopBudget: 8,
    tokenBudget: 900_000,
    gates: [
      { name: 'Build + tests', agent: 'Triage' },
      { name: 'Semgrep & Trivy', agent: 'Security fixer' },
      { name: 'Code review', agent: 'Reviewer' },
      { name: 'E2E preview', agent: 'QA / E2E' },
    ],
  },
  approval: { loopBudget: 5, tokenBudget: 900_000, gates: [] },
  deploy: {
    loopBudget: 5,
    tokenBudget: 900_000,
    gates: [
      { name: 'Cosign & SLSA', agent: 'Release' },
      { name: 'Staging smoke', agent: 'Release' },
    ],
  },
}

export const CI_GATES = STAGE_RUNS.gates.gates.map((gate) => gate.name)

/** The whole journey of a ticket, one row per worker. */
export const AGENT_JOURNEY = [
  { agent: 'Refiner', stage: 'refine', job: 'Cleans the text and writes acceptance criteria' },
  { agent: 'Architect', stage: 'plan', job: 'Writes the design note and sets the risk tier' },
  { agent: 'Test author', stage: 'build', job: 'Writes failing tests first' },
  { agent: 'Coder', stage: 'build', job: 'Writes the code until the tests pass' },
  { agent: 'Triage', stage: 'gates', job: 'Runs the build and sorts any failure' },
  { agent: 'Security fixer', stage: 'gates', job: 'Clears security scanner findings' },
  { agent: 'Reviewer', stage: 'gates', job: 'Checks the change does what was asked' },
  { agent: 'QA / E2E', stage: 'gates', job: 'Tests it in a browser' },
  { agent: 'You', stage: 'approval', job: 'Approve the release (Tier 2 only)' },
  { agent: 'Release', stage: 'deploy', job: 'Signs it and rolls it out in steps' },
  { agent: 'SRE observer', stage: 'deploy', job: 'Watches production and closes the ticket' },
]

const JOURNEY_STAGES = ['refine', 'plan', 'build', 'gates', 'approval', 'deploy', 'done']

const TOKENS_PER_STEP = 15_000

export function filterTickets(tickets, { project = 'All', team = 'All' } = {}) {
  return tickets.filter((ticket) => {
    const matchProject = project === 'All' || ticket.project === project
    const matchTeam = team === 'All' || ticket.team === team
    return matchProject && matchTeam
  })
}

export function groupTicketsByStage(tickets) {
  const grouped = Object.fromEntries(STAGES.map((stage) => [stage.id, []]))
  for (const ticket of tickets) {
    if (grouped[ticket.stage]) {
      grouped[ticket.stage].push(ticket)
    }
  }
  return grouped
}

export function computeInFlightSummary(tickets) {
  const total = tickets.filter((t) => t.stage !== 'done').length
  const blocked = tickets.filter((t) => t.stage === 'blocked').length
  const inFlight = total - blocked
  const building = tickets.filter((t) => t.stage === 'build').length
  const inGates = tickets.filter((t) => t.stage === 'gates').length
  const awaitingApproval = tickets.filter((t) => t.stage === 'approval').length
  return { total, inFlight, building, inGates, blocked, awaitingApproval }
}

export function formatLoopLabel(ticket) {
  if (ticket.paused && ticket.stage !== 'blocked') return 'paused'
  if (ticket.stage === 'gates') {
    return `CI ${ticket.loopsUsed}/${ticket.loopBudget}`
  }
  if (ticket.stage === 'build') {
    return `loop ${ticket.loopsUsed}/${ticket.loopBudget}`
  }
  return ticket.statusNote
}

export function getBudgetRatio(ticket) {
  if (!ticket.loopBudget || ticket.loopBudget <= 0) return 0
  return Math.min(1, ticket.loopsUsed / ticket.loopBudget)
}

export function formatTokens(tokens) {
  if (tokens >= 1_000_000) return `${Number((tokens / 1_000_000).toFixed(tokens >= 10_000_000 ? 0 : 1))} M`
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)} k`
  return `${tokens}`
}

export function formatCurrency(amount) {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount < 100 ? 2 : 0,
    maximumFractionDigits: amount < 100 ? 2 : 0,
  })}`
}

export function createAuditEntry({
  id,
  actor,
  ticketId = null,
  action,
  detail,
  kind = 'control',
  at = Date.now(),
}) {
  const date = new Date(at)
  return {
    id: id || `evt-${at}-${Math.random().toString(36).slice(2, 7)}`,
    at: date.toISOString(),
    time: date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    actor,
    ticketId,
    action,
    detail,
    kind,
  }
}

const unchanged = (ticket, summary) => ({ ticket, changed: false, summary })
const changed = (ticket, summary) => ({ ticket, changed: true, summary })

// The simulated CI fails one check once on some tickets, so the fix loop is visible.
function pickFailingGate(ticket) {
  const number = Number(ticket.id.match(/\d+$/)?.[0] ?? 0)
  return number % 3 === 0 ? -1 : number % STAGE_RUNS.gates.gates.length
}

function enterStage(ticket, stage, { firstVisit = true } = {}) {
  const run = STAGE_RUNS[stage]
  const failing = stage === 'gates' && firstVisit ? pickFailingGate(ticket) : -1
  const gates = run.gates.map((gate, index) => ({
    ...gate,
    status: 'running',
    ...(index === failing && { willFail: true }),
  }))
  if (stage === 'approval') gates.push({ name: 'Human T2 approval', status: 'warn' })
  const note = { deploy: 'staging', approval: 'awaiting approval' }[stage]
  return {
    ...ticket,
    stage,
    agent: gates[0].agent ?? 'You',
    loopsUsed: 1,
    loopBudget: run.loopBudget,
    tokensUsed: 0,
    tokenBudget: run.tokenBudget,
    gates,
    // Approving a T2 plan does not pre-approve its release.
    humanApproved: stage === 'approval' ? false : ticket.humanApproved,
    canaryWeight: null,
    blockedFrom: null,
    statusNote: note || gates[0].name,
  }
}

/** A brand-new ticket in Refine. The Architect sets the tier unless one is given. */
export function createTicket({ id, title, description = '', project, team, tier = 'TBD' }) {
  return enterStage(
    {
      id,
      title,
      description,
      project,
      team,
      tier,
      humanApproved: false,
      paused: false,
      acceptanceCriteria: [],
    },
    'refine',
  )
}

const T2_PATTERN =
  /\b(?:migrat\w*|database|schema|auth\w*|log-?in|password\w*|payments?|refunds?|billing|security|encrypt\w*|delete|production)\b/i
const T0_PATTERN = /\b(?:docs?|documentation|readme|typos?|wording|copy|colou?rs?|comments?)\b/i

export function classifyRisk(text) {
  if (T2_PATTERN.test(text)) return 'T2'
  return T0_PATTERN.test(text) ? 'T0' : 'T1'
}

function draftCriteria({ title, description }) {
  const points = description
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
  return [...new Set([...points.slice(0, 4), `"${title}" works and existing tests stay green`])]
}

/** What finishing a step changes on the ticket, and how the agent reports it. */
function completeGate(ticket, gate) {
  switch (gate.name) {
    case 'Acceptance criteria': {
      if (ticket.acceptanceCriteria.length > 0) break
      const acceptanceCriteria = draftCriteria(ticket)
      return {
        patch: { acceptanceCriteria },
        detail: `wrote ${acceptanceCriteria.length} acceptance criteria`,
      }
    }
    case 'Risk tiering': {
      const tier =
        ticket.tier === 'TBD'
          ? (ticket.requestedTier ?? classifyRisk(`${ticket.title} ${ticket.description}`))
          : ticket.tier
      const waits = tier === 'T2' && !ticket.humanApproved
      return {
        patch: { tier, ...(waits && { statusNote: 'plan needs approval' }) },
        detail: `set risk tier ${tier}${waits ? '; waiting for you to approve the plan' : ''}`,
      }
    }
    case 'Design note':
      return { patch: {}, detail: 'wrote the design note' }
    case 'Failing tests first':
      return { patch: {}, detail: 'wrote failing tests for every criterion' }
    case 'Implementation':
      return { patch: {}, detail: 'implemented the change' }
  }
  return { patch: {}, detail: `${gate.name} passed` }
}

/** Moves a ticket one step along the delivery flow, refusing to skip a check. */
function advanceTicket(ticket) {
  const failed = ticket.gates?.find((gate) => gate.status === 'fail')
  if (failed) return unchanged(ticket, `Cannot advance: ${failed.name} failed; retry it first`)
  const running = ticket.gates?.find((gate) => gate.status === 'running')
  if (running) return unchanged(ticket, `Cannot advance: ${running.name} is still running`)

  switch (ticket.stage) {
    case 'refine':
      return changed(enterStage(ticket, 'plan'), 'Advanced ticket to plan')
    case 'plan':
      return changed(enterStage(ticket, 'build'), 'Advanced ticket to build')
    case 'build':
      return changed(enterStage(ticket, 'gates'), 'Advanced ticket to gates')
    case 'gates': {
      const next = ticket.tier === 'T2' ? 'approval' : 'deploy'
      return changed(
        { ...enterStage(ticket, next), ciLoops: ticket.loopsUsed },
        `Advanced ticket to ${next}`,
      )
    }
    case 'approval':
      if (ticket.tier === 'T2' && !ticket.humanApproved) {
        return unchanged(
          ticket,
          'OPA policy blocked promotion: Tier 2 requires human approval first',
        )
      }
      return changed(enterStage(ticket, 'deploy'), 'Advanced ticket to deploy')
    case 'deploy': {
      if (ticket.canaryWeight === 100) {
        return changed(
          { ...ticket, stage: 'done', statusNote: 'done' },
          'Promoted to 100%; ticket closed as done',
        )
      }
      const weight = CANARY_WEIGHTS[CANARY_WEIGHTS.indexOf(ticket.canaryWeight) + 1]
      return changed(
        {
          ...ticket,
          canaryWeight: weight,
          statusNote: `canary ${weight}%`,
          agent: weight === 100 ? 'SRE observer' : 'Release',
        },
        `Canary at ${weight}%, analysis passed`,
      )
    }
    default:
      return unchanged(ticket, 'Cannot advance from current stage')
  }
}

/** Which operator controls make sense for a ticket right now. */
export function getAvailableActions(ticket) {
  const active = ticket.stage !== 'done' && ticket.stage !== 'blocked'
  const needsApproval =
    ticket.stage === 'approval' || (ticket.tier === 'T2' && !ticket.humanApproved)
  return {
    approve: active && ticket.stage !== 'deploy' && needsApproval,
    retry:
      ticket.stage === 'blocked' ||
      (active && ticket.stage !== 'approval' && ticket.stage !== 'deploy'),
    pause: active && !ticket.paused,
    resume: active && ticket.paused,
    advance: active,
    rollback: ticket.stage === 'deploy' && ticket.canaryWeight != null,
    stop: active,
  }
}

export function applyTicketControlAction(ticket, action, { autonomyEnabled = true } = {}) {
  const available = getAvailableActions(ticket)
  if (!Object.hasOwn(available, action)) return unchanged(ticket, `Unknown action: ${action}`)
  if (!available[action]) {
    return unchanged(ticket, `Cannot ${action} a ticket in ${ticket.stage}`)
  }
  if (!autonomyEnabled && (action === 'retry' || action === 'advance')) {
    return unchanged(ticket, `Cannot ${action}: global kill switch is engaged`)
  }

  switch (action) {
    case 'approve':
      if (ticket.stage !== 'approval') {
        return changed(
          { ...ticket, humanApproved: true, statusNote: 'plan approved' },
          `Approved ${ticket.tier} work to proceed; release still needs its own approval`,
        )
      }
      return changed(
        { ...enterStage(ticket, 'deploy'), humanApproved: true, paused: false },
        `Approved ${ticket.tier} change; promoted to Deploy (staging queued)`,
      )

    case 'retry': {
      const loopBudget =
        ticket.loopsUsed >= ticket.loopBudget ? ticket.loopBudget + 2 : ticket.loopBudget
      const tokenBudget =
        ticket.tokensUsed >= ticket.tokenBudget * 0.9
          ? ticket.tokenBudget + 200_000
          : ticket.tokenBudget
      if (ticket.stage === 'blocked') {
        // Work goes back through every check of its stage, and through CI if it got that far.
        const stage = ['refine', 'plan', 'build'].includes(ticket.blockedFrom)
          ? ticket.blockedFrom
          : 'gates'
        return changed(
          {
            ...enterStage(ticket, stage, { firstVisit: false }),
            loopsUsed: ticket.loopsUsed,
            loopBudget,
            tokensUsed: ticket.tokensUsed,
            tokenBudget,
            paused: false,
            humanApproved: false,
            // Retrying a ticket the input guard held means a person has read it.
            inputReviewed: true,
          },
          `Retried ticket in ${stage} (budget ${ticket.loopsUsed}/${loopBudget})`,
        )
      }
      const gates = (ticket.gates ?? []).map((gate) =>
        gate.status === 'fail' ? { ...gate, status: 'running' } : gate,
      )
      return changed(
        { ...ticket, paused: false, loopBudget, tokenBudget, gates, statusNote: 'retrying' },
        `Retried ticket in ${ticket.stage} (budget ${ticket.loopsUsed}/${loopBudget})`,
      )
    }

    case 'pause':
      return changed({ ...ticket, paused: true }, 'Paused autonomous execution for this ticket')

    case 'resume':
      return changed({ ...ticket, paused: false }, 'Resumed autonomous execution for this ticket')

    case 'stop':
      return changed(
        {
          ...ticket,
          stage: 'blocked',
          blockedFrom: ticket.stage,
          paused: true,
          statusNote: 'stopped by operator',
        },
        'Stopped ticket and moved to Blocked',
      )

    case 'rollback':
      return changed(
        {
          ...ticket,
          stage: 'blocked',
          blockedFrom: 'deploy',
          paused: true,
          canaryWeight: null,
          statusNote: 'rolled back',
          gates: [
            ...(ticket.gates ?? []),
            { name: `Canary ${ticket.canaryWeight}% analysis`, status: 'fail' },
          ],
        },
        `Canary analysis failed at ${ticket.canaryWeight}%; rolled back to the stable version`,
      )

    case 'advance':
      if (ticket.paused) return unchanged(ticket, 'Cannot advance: ticket is paused')
      return advanceTicket(ticket)
  }
}

/** One autonomous step for one ticket. Returns null when an agent may not act on it. */
export function stepTicket(original, { autonomyEnabled }) {
  let ticket = original
  if (ticket.paused || ['approval', 'blocked', 'done'].includes(ticket.stage)) return null

  const { allowed, reasons } = evaluateAgentRun({
    globalAutonomyEnabled: autonomyEnabled,
    trustedInitiatorRole: true,
    loopsUsed: ticket.loopsUsed,
    loopBudget: ticket.loopBudget,
    tokensUsed: ticket.tokensUsed,
    tokenBudget: ticket.tokenBudget,
    riskTier: ticket.tier,
    humanApproved: ticket.humanApproved,
  })
  if (!allowed) {
    const exhausted = reasons.every((reason) => reason.endsWith('_budget_exhausted'))
    if (!exhausted) return null
    return {
      ticket: {
        ...ticket,
        stage: 'blocked',
        blockedFrom: ticket.stage,
        paused: true,
        statusNote: 'budget exhausted',
      },
      actor: 'Orchestrator',
      kind: 'alert',
      detail: `escalated: ${reasons.join(', ').replaceAll('_', ' ')}`,
    }
  }

  const work = (agent, patch) => ({
    ...ticket,
    tokensUsed: ticket.tokensUsed + TOKENS_PER_STEP,
    usage: { ...ticket.usage, [agent]: (ticket.usage?.[agent] ?? 0) + TOKENS_PER_STEP },
    ...patch,
  })
  const replaceGate = (gate, patch) =>
    ticket.gates.map((item) => (item === gate ? { ...item, ...patch } : item))

  const failed = ticket.gates.find((gate) => gate.status === 'fail')
  if (failed) {
    const loopsUsed = ticket.loopsUsed + 1
    if (failed.fixable) {
      const fixer = failed.agent === 'Security fixer' ? 'Security fixer' : 'Coder'
      return {
        ticket: work(fixer, {
          loopsUsed,
          agent: failed.agent,
          gates: replaceGate(failed, { status: 'running', fixable: false }),
        }),
        actor: fixer,
        kind: 'agent',
        detail: `fixed ${failed.name}; checking again (loop ${loopsUsed}/${ticket.loopBudget})`,
      }
    }
    return {
      ticket: work(ticket.agent, { loopsUsed }),
      actor: ticket.agent,
      kind: 'gate',
      detail: `${failed.name} failed again (loop ${loopsUsed}/${ticket.loopBudget})`,
    }
  }

  const running = ticket.gates.find((gate) => gate.status === 'running')
  if (running) {
    const actor = running.agent ?? ticket.agent
    if (running.willFail) {
      const fixer = running.agent === 'Security fixer' ? 'Security fixer' : 'Coder'
      return {
        ticket: work(actor, {
          agent: fixer,
          gates: replaceGate(running, {
            status: 'fail',
            willFail: false,
            fixable: true,
            failedOnce: true,
          }),
        }),
        actor,
        kind: 'gate',
        detail: `${running.name} failed; sent back to ${fixer}`,
      }
    }
    if (running.name === 'Untrusted input guard' && !ticket.inputReviewed) {
      const title = sanitizeUntrustedInput(ticket.title)
      const description = sanitizeUntrustedInput(ticket.description ?? '')
      const cleaned = {
        title: title.sanitizedText || 'Untitled issue',
        description: description.sanitizedText,
      }
      if (title.riskLevel === 'high' || description.riskLevel === 'high') {
        return {
          ticket: work(actor, {
            ...cleaned,
            stage: 'blocked',
            blockedFrom: 'refine',
            paused: true,
            statusNote: 'unsafe text found',
            gates: replaceGate(running, { status: 'fail' }),
          }),
          actor: 'Orchestrator',
          kind: 'alert',
          detail: 'input guard found instructions aimed at agents; a person must review it',
        }
      }
      ticket = { ...ticket, ...cleaned }
    }
    const { patch, detail } = completeGate(ticket, running)
    const gates = replaceGate(running, { status: 'pass' })
    const next = gates.find((gate) => gate.status === 'running')
    return {
      ticket: work(actor, {
        gates,
        agent: next?.agent ?? ticket.agent,
        ...(next && ['refine', 'plan'].includes(ticket.stage) && { statusNote: next.name }),
        gateLog: [
          ...(ticket.gateLog ?? []),
          { gate: running.name, firstPass: !running.failedOnce },
        ],
        ...patch,
      }),
      actor,
      kind: 'gate',
      detail,
    }
  }

  const result = advanceTicket(work(ticket.agent))
  if (!result.changed) return null
  const isDeploy = ticket.stage === 'deploy'
  return {
    ticket: result.ticket,
    actor: isDeploy ? ticket.agent : 'Orchestrator',
    kind: isDeploy ? 'deploy' : 'agent',
    detail: isDeploy ? result.summary : `${ticket.stage} finished; moved to ${result.ticket.stage}`,
  }
}

/** Open items derived from live ticket state, most severe first. */
export function computeAlerts(tickets) {
  const alerts = []
  for (const ticket of tickets) {
    const base = { ticketId: ticket.id }
    if (ticket.stage === 'done') continue
    if (ticket.stage === 'blocked') {
      alerts.push({
        ...base,
        id: `blocked-${ticket.id}`,
        severity: 'error',
        title: `${ticket.id} · Agent blocked`,
        detail: `${ticket.statusNote}; retry to resume`,
      })
      continue
    }
    if (ticket.stage === 'approval') {
      alerts.push({
        ...base,
        id: `approval-${ticket.id}`,
        severity: 'warn',
        title: `${ticket.id} · Tier 2 approval`,
        detail: `${ticket.title} (${ticket.statusNote})`,
      })
      continue
    }
    if (ticket.tier === 'T2' && !ticket.humanApproved) {
      alerts.push({
        ...base,
        id: `plan-${ticket.id}`,
        severity: 'warn',
        title: `${ticket.id} · Approve the plan`,
        detail: `Tier 2 work waits in ${ticket.stage} until you approve it`,
      })
      continue
    }
    const loops = getBudgetRatio(ticket)
    const tokens = ticket.tokenBudget ? ticket.tokensUsed / ticket.tokenBudget : 0
    if (loops >= 0.75 || tokens >= 0.85) {
      const failing = ticket.gates?.find((gate) => gate.status === 'fail')
      alerts.push({
        ...base,
        id: `budget-${ticket.id}`,
        severity: 'warn',
        title: `${ticket.id} · budget ${Math.round(Math.max(loops, tokens) * 100)}% used`,
        detail: `${ticket.loopsUsed} of ${ticket.loopBudget} loops${failing ? `, ${failing.name} failing` : ''}`,
      })
    }
  }
  return alerts.sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1))
}

/** Where every agent stands on one ticket: done, working, waiting, stopped or skipped. */
export function getAgentProgress(ticket) {
  const blocked = ticket.stage === 'blocked'
  const stage = blocked ? (ticket.blockedFrom ?? 'gates') : ticket.stage
  const current = JOURNEY_STAGES.indexOf(stage)

  return AGENT_JOURNEY.map((row) => {
    const position = JOURNEY_STAGES.indexOf(row.stage)
    const status = () => {
      if (row.stage === 'approval' && ticket.tier !== 'T2') {
        return ticket.tier === 'TBD' ? 'waiting' : 'skipped'
      }
      if (position < current) return 'done'
      if (position > current) return 'waiting'
      if (row.agent === ticket.agent) return blocked ? 'stopped' : 'working'
      if (row.stage === 'deploy') return ticket.agent === 'SRE observer' ? 'done' : 'waiting'
      const own = ticket.gates.filter((gate) => gate.agent === row.agent)
      return own.length > 0 && own.every((gate) => gate.status === 'pass') ? 'done' : 'waiting'
    }
    return { ...row, status: status() }
  })
}
