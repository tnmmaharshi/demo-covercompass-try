import { readAiState } from './github.js'

const AI_BRANCH = /^agent\/feat\//
const BOT = 'github-actions[bot]'
const newest = (dates) => dates.filter(Boolean).sort().at(-1)
const clean = (text) => (text ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/ai\b/i, '').trim()

/** An AI branch names its issue, so an issue and all its pull requests are one piece of work. */
export function workKey(pull) {
  const issue = pull.head.ref.match(/^agent\/feat\/issue-(\d+)-/)?.[1]
  return issue ? `issue-${issue}` : `pr-${pull.number}`
}

/** Every finished piece of work, newest first. GitHub keeps the records, so nothing is lost. */
export function buildHistory({ issues, pulls }, activeKeys = new Set()) {
  const groups = new Map()
  const group = (key) => groups.get(key) ?? groups.set(key, { key, issue: null, pulls: [] }).get(key)
  // GitHub's issue list also contains pull requests.
  for (const issue of issues) if (!issue.pull_request) group(`issue-${issue.number}`).issue = issue
  for (const pull of pulls) group(workKey(pull)).pulls.push(pull)

  const entries = []
  for (const { key, issue, pulls: own } of groups.values()) {
    const merged = own.filter((pull) => pull.merged_at)
    const ongoing = own.some((pull) => pull.state === 'open') || activeKeys.has(key)
    const finished = issue?.state === 'closed' || own.some((pull) => pull.state === 'closed')
    if (merged.length === 0 && (ongoing || !finished)) continue
    const first = issue ?? own[0]
    entries.push({
      key,
      number: first.number,
      title: first.title,
      url: first.html_url,
      request: clean(first.body),
      startedBy: first.user?.login ?? 'Someone',
      startedAt: first.created_at,
      endedAt: merged.length ? newest(merged.map((pull) => pull.merged_at)) : newest([issue?.closed_at, ...own.map((pull) => pull.closed_at)]),
      outcome: merged.length ? 'published' : own.length ? 'discarded' : 'closed',
      isWebsite: Boolean(issue) || own.some((pull) => AI_BRANCH.test(pull.head.ref)),
      issueNumber: issue?.number ?? null,
      pulls: own
        .map((pull) => ({ number: pull.number, url: pull.html_url, openedAt: pull.created_at, closedAt: pull.closed_at, mergedAt: pull.merged_at }))
        .sort((a, b) => a.number - b.number),
    })
  }
  return entries.sort((a, b) => (b.endedAt ?? '').localeCompare(a.endedAt ?? ''))
}

/** What happened to one piece of work, oldest first. */
export function buildTimeline(entry, comments) {
  const steps = [{ at: entry.startedAt, who: entry.startedBy, text: 'Created the task.' }]
  for (const { user, body, created_at: at } of comments) {
    if (user.login === BOT) {
      const ai = readAiState(null, [{ user, body, created_at: at }], Infinity)
      if (ai) steps.push({ at, who: 'AI coder', text: ai.state === 'question' ? `Asked: ${ai.text}` : ai.text })
    } else if (!user.login.endsWith('[bot]')) {
      steps.push({ at, who: user.login, text: /^\s*\/ai\b/i.test(body) ? `Asked the AI: ${clean(body)}` : clean(body) })
    }
  }
  for (const pull of entry.pulls) {
    if (entry.issueNumber) steps.push({ at: pull.openedAt, who: 'GitHub', text: `Pull request #${pull.number} was opened.` })
    if (pull.mergedAt) steps.push({ at: pull.mergedAt, who: 'GitHub', text: `Pull request #${pull.number} was ${entry.isWebsite ? 'published' : 'merged'}.` })
    else if (pull.closedAt) steps.push({ at: pull.closedAt, who: 'GitHub', text: `Pull request #${pull.number} was closed without publishing.` })
  }
  if (entry.outcome === 'closed') steps.push({ at: entry.endedAt, who: 'GitHub', text: 'The task was closed.' })
  return steps.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
}
