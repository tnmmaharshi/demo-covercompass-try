export const STAGES = [
  { id: 'refine', label: 'Refine' },
  { id: 'plan', label: 'Plan' },
  { id: 'build', label: 'Build' },
  { id: 'gates', label: 'Gates' },
  { id: 'approval', label: 'Approval' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'blocked', label: 'Blocked' },
]

const STAGE_ORDER = ['refine', 'plan', 'build', 'gates', 'approval', 'deploy']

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
  const total = tickets.length
  const blocked = tickets.filter((t) => t.stage === 'blocked').length
  const inFlight = total - blocked
  const building = tickets.filter((t) => t.stage === 'build').length
  const inGates = tickets.filter((t) => t.stage === 'gates').length
  const awaitingApproval = tickets.filter((t) => t.stage === 'approval').length
  return { total, inFlight, building, inGates, blocked, awaitingApproval }
}

export function formatLoopLabel(ticket) {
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
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(tokens >= 10_000_000 ? 0 : 1)} M`
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)} k`
  return `${tokens}`
}

export function formatCurrency(amount) {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount < 100 ? 2 : 0,
    maximumFractionDigits: amount < 100 ? 2 : 0,
  })}`
}

export function createAuditEntry({ actor, ticketId, action, detail, kind = 'control', timestamp }) {
  const time =
    timestamp ||
    new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    })
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time,
    actor,
    ticketId,
    action,
    detail,
    kind,
  }
}

export function applyTicketControlAction(ticket, action) {
  switch (action) {
    case 'approve':
      if (ticket.stage !== 'approval') return { ticket, changed: false, summary: 'No approval pending' }
      return {
        ticket: {
          ...ticket,
          stage: 'deploy',
          humanApproved: true,
          statusNote: 'staging queued',
          paused: false,
        },
        changed: true,
        summary: `Approved ${ticket.tier} change; promoted to Deploy (staging queued)`,
      }

    case 'retry': {
      const nextBudget =
        ticket.loopsUsed >= ticket.loopBudget ? ticket.loopBudget + 2 : ticket.loopBudget
      const targetStage = ticket.stage === 'blocked' ? 'gates' : ticket.stage
      return {
        ticket: {
          ...ticket,
          stage: targetStage,
          paused: false,
          loopBudget: nextBudget,
          statusNote: targetStage === 'gates' ? `CI ${ticket.loopsUsed}/${nextBudget}` : 'retrying',
        },
        changed: true,
        summary: `Retried ticket in ${targetStage} (budget ${ticket.loopsUsed}/${nextBudget})`,
      }
    }

    case 'pause':
      return {
        ticket: { ...ticket, paused: true, statusNote: 'paused by operator' },
        changed: true,
        summary: 'Paused autonomous execution for this ticket',
      }

    case 'resume':
      return {
        ticket: { ...ticket, paused: false, statusNote: 'resumed' },
        changed: true,
        summary: 'Resumed autonomous execution for this ticket',
      }

    case 'stop':
      return {
        ticket: { ...ticket, stage: 'blocked', paused: true, statusNote: 'stopped by operator' },
        changed: true,
        summary: 'Stopped ticket and moved to Blocked',
      }

    case 'advance': {
      const idx = STAGE_ORDER.indexOf(ticket.stage)
      if (idx === -1 || idx === STAGE_ORDER.length - 1) {
        return { ticket, changed: false, summary: 'Cannot advance from current stage' }
      }
      const nextStage = STAGE_ORDER[idx + 1]
      if (nextStage === 'deploy' && ticket.tier === 'T2' && !ticket.humanApproved) {
        return {
          ticket,
          changed: false,
          summary: 'OPA policy blocked promotion: Tier 2 requires human approval first',
        }
      }
      return {
        ticket: {
          ...ticket,
          stage: nextStage,
          statusNote: nextStage === 'deploy' ? 'canary 5%' : `entered ${nextStage}`,
        },
        changed: true,
        summary: `Advanced ticket to ${nextStage}`,
      }
    }

    default:
      return { ticket, changed: false, summary: `Unknown action: ${action}` }
  }
}
