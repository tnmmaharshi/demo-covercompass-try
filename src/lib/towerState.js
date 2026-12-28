import {
  applyTicketControlAction,
  createAuditEntry,
  createTicket,
  stepTicket,
} from './controlTower.js'

export const STORAGE_KEY = 'control-tower:v2'
const MAX_AGENT_EVENTS = 100

export function createInitialState({ tickets = [], events = [], sample = false } = {}) {
  return { tickets, events, sample, autonomyEnabled: true, cursor: 0, sequence: 0, issueCount: 0 }
}

export const nextIssueId = (state) => `DEV-${101 + state.issueCount}`

const TEAM_BY_PROJECT = { Payments: 'Payments', Checkout: 'Checkout', Platform: 'Core' }

function createIssue(state, { title, description, project, tier, at }) {
  if (!title.trim()) return state
  const ticket = createTicket({
    id: nextIssueId(state),
    title: title.trim(),
    description,
    project,
    team: TEAM_BY_PROJECT[project],
    tier: tier || undefined,
  })
  // A T2 plan is approved after the Architect has written it, so the tier is applied there.
  const pending = ticket.tier === 'T2' ? { ...ticket, tier: 'TBD', requestedTier: 'T2' } : ticket
  return record(
    {
      ...state,
      issueCount: state.issueCount + 1,
      tickets: [...state.tickets, { ...pending, createdAt: at }],
    },
    { actor: 'Operator', ticketId: ticket.id, action: 'create', detail: 'Created the issue' },
    at,
  )
}

function record(state, entry, at) {
  const sequence = state.sequence + 1
  const events = [createAuditEntry({ ...entry, id: `evt-${sequence}`, at }), ...state.events]
  // Old agent chatter is dropped; operator actions are the audit trail and never are.
  let agentEvents = 0
  return {
    ...state,
    sequence,
    events: events.filter((evt) => evt.kind === 'control' || ++agentEvents <= MAX_AGENT_EVENTS),
  }
}

const replaceTicket = (tickets, next, at) =>
  tickets.map((t) => {
    if (t.id !== next.id) return t
    return next.stage === 'done' && t.stage !== 'done' ? { ...next, doneAt: at } : next
  })

function control(state, { ticketId, action, at }) {
  const target = state.tickets.find((t) => t.id === ticketId)
  if (!target) return state

  const result = applyTicketControlAction(target, action, {
    autonomyEnabled: state.autonomyEnabled,
  })
  let next = result.changed
    ? {
        ...state,
        tickets: replaceTicket(
          state.tickets,
          {
            ...result.ticket,
            assisted: true,
            ...(action === 'rollback' && {
              rolledBackAt: at,
              rollbacks: (target.rollbacks ?? 0) + 1,
            }),
          },
          at,
        ),
      }
    : state
  next = record(
    next,
    {
      actor: 'Operator',
      ticketId,
      action,
      detail: result.changed ? result.summary : `Denied: ${result.summary}`,
      kind: 'control',
    },
    at,
  )

  if (result.changed && action === 'rollback') {
    const bug = {
      ...createTicket({
        id: `BUG-${next.sequence}`,
        title: `Canary regression in ${target.id}: ${target.title}`,
        description: `Canary analysis for ${target.id} passes through 100%`,
        project: target.project,
        team: target.team,
        tier: 'T1',
      }),
      createdAt: at,
    }
    next = record(
      { ...next, tickets: [...next.tickets, bug] },
      {
        actor: 'SRE observer',
        ticketId: bug.id,
        action: 'open-bug',
        detail: `opened for the ${ticketId} rollback; Slack alert simulated`,
        kind: 'alert',
      },
      at,
    )
  }
  return next
}

/** Lets the next eligible ticket take one step, round-robin so none is starved. */
function tick(state, { at }) {
  const count = state.tickets.length
  for (let offset = 0; offset < count; offset += 1) {
    const index = (state.cursor + offset) % count
    const step = stepTicket(state.tickets[index], state)
    if (!step) continue
    return record(
      { ...state, cursor: (index + 1) % count, tickets: replaceTicket(state.tickets, step.ticket, at) },
      {
        actor: step.actor,
        ticketId: step.ticket.id,
        action: 'step',
        detail: step.detail,
        kind: step.kind,
      },
      at,
    )
  }
  return state
}

export function towerReducer(state, action) {
  switch (action.type) {
    case 'tick':
      return tick(state, action)
    case 'create':
      return createIssue(state, action)
    case 'control':
      return control(state, action)
    case 'toggle-autonomy': {
      const autonomyEnabled = !state.autonomyEnabled
      return record(
        { ...state, autonomyEnabled },
        {
          actor: 'Operator',
          action: autonomyEnabled ? 'resume_all' : 'pause_all',
          detail: autonomyEnabled
            ? 'Global kill switch released; autonomous runs resumed'
            : 'Global kill switch engaged; all autonomous runs paused',
        },
        action.at,
      )
    }
    case 'reset':
      return action.initial
    default:
      return state
  }
}

/** Restores saved state, falling back to the sample data if it is missing or malformed. */
export function loadState(storage, initial) {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY))
    const valid =
      Array.isArray(saved?.tickets) &&
      saved.tickets.every((t) => t?.id && t.stage && t.tier && Array.isArray(t.gates)) &&
      Array.isArray(saved.events) &&
      saved.events.every((e) => e?.id && e.kind) &&
      typeof saved.autonomyEnabled === 'boolean' &&
      Number.isInteger(saved.cursor) &&
      Number.isInteger(saved.sequence) &&
      Number.isInteger(saved.issueCount)
    return valid ? saved : initial
  } catch {
    return initial
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be full or disabled; the dashboard still works for this visit.
  }
}
