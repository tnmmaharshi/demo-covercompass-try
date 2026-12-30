import { CI_GATES, formatCurrency } from './controlTower.js'

const DAY = 86_400_000
const RANGE_DAYS = { 'Last 7 days': 7, 'Last 30 days': 30, 'Last 90 days': 90 }
// Same blended price as the sample data: $1,416 for 252 M tokens.
const COST_PER_TOKEN = 1416 / 252_000_000
const LOOP_BUCKETS = ['1', '2', '3', '4', '5', '6', '7', '8+']

export function median(values) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function formatDuration(ms) {
  if (ms === null) return '–'
  if (ms < 60_000) return `${Math.round(ms / 1000)} s`
  if (ms < 3_600_000) return `${(ms / 60_000).toFixed(1)} min`
  return `${(ms / 3_600_000).toFixed(1)} h`
}

const percent = (part, whole) => (whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`)

/** Every dashboard number, computed from the issues on this board instead of sample figures. */
export function computeLiveMetrics(tickets, timeRange, now) {
  const since = now - RANGE_DAYS[timeRange] * DAY
  const recent = tickets.filter((t) => (t.doneAt ?? now) >= since)
  const done = recent.filter((t) => t.stage === 'done')
  const autonomous = done.filter((t) => !t.assisted).length
  const rollbacks = recent.reduce((sum, t) => sum + (t.rollbacks ?? 0), 0)
  const recovered = done.filter((t) => t.rolledBackAt)

  const tokensByAgent = {}
  for (const ticket of recent) {
    for (const [agent, tokens] of Object.entries(ticket.usage ?? {})) {
      tokensByAgent[agent] = (tokensByAgent[agent] ?? 0) + tokens
    }
  }
  const spend = Object.entries(tokensByAgent)
    .map(([agent, tokens]) => ({ agent, tokens, cost: tokens * COST_PER_TOKEN }))
    .sort((a, b) => b.tokens - a.tokens)
  const doneCost =
    done.flatMap((t) => Object.values(t.usage ?? {})).reduce((sum, n) => sum + n, 0) *
    COST_PER_TOKEN

  const gateLog = recent.flatMap((t) => t.gateLog ?? [])
  const gateRates = CI_GATES.map((gate) => {
    const runs = gateLog.filter((entry) => entry.gate === gate)
    const passed = runs.filter((entry) => entry.firstPass).length
    return { gate, rate: runs.length ? Math.round((passed / runs.length) * 100) : null }
  })

  const loops = recent.filter((t) => t.ciLoops).map((t) => t.ciLoops)
  const weekly = Array.from({ length: 12 }, (_, index) => {
    const end = now - (11 - index) * 7 * DAY
    const inWeek = tickets.filter((t) => t.doneAt > end - 7 * DAY && t.doneAt <= end)
    const assisted = inWeek.filter((t) => t.assisted).length
    return { week: `W${index + 1}`, autonomous: inWeek.length - assisted, assisted }
  })

  return {
    preset: {
      neutral: true,
      autonomousCompletion: {
        value: percent(autonomous, done.length),
        delta: `${autonomous} of ${done.length} without help`,
      },
      leadTime: {
        value: formatDuration(median(done.map((t) => t.doneAt - t.createdAt))),
        delta: 'median, simulated speed',
      },
      deployFrequency: { value: `${done.length}`, delta: `released, ${timeRange.toLowerCase()}` },
      changeFailureRate: {
        value: percent(rollbacks, done.length + rollbacks),
        delta: `${rollbacks} rollback${rollbacks === 1 ? '' : 's'}`,
      },
      recoveryTime: {
        value: formatDuration(median(recovered.map((t) => t.doneAt - t.rolledBackAt))),
        delta: 'median, rollback to fix',
      },
      costPerTicket: {
        value: done.length ? formatCurrency(doneCost / done.length) : '–',
        delta: 'simulated token use',
      },
    },
    spend,
    gateRates,
    weekly,
    ciLoops: LOOP_BUCKETS.map((bucket, index) => ({
      bucket,
      count: loops.filter((n) => Math.min(n, 8) === index + 1).length,
    })),
    loopsMeta: loops.length ? `n = ${loops.length} · median ${median(loops)}` : 'no data yet',
  }
}
