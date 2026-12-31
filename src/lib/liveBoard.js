import { formatDuration, median } from './liveMetrics.js'

/** The way of every task, from the request to the live website. */
export const TRACK = ['Asked', 'AI building', 'Preview', 'Checks', 'Ready', 'Published']

// Where each status is on the track, what comes next, and the button that leads there.
// `person` marks the ones that wait for a person; `halted` the ones where something went wrong.
const STATUS = {
  'not-started': { index: 0, person: true, next: 'The AI has not started yet.', action: 'Start the AI' },
  working: { index: 1, next: 'The AI is changing the website.', action: 'Open' },
  question: { index: 1, person: true, halted: true, next: 'The AI asked you a question.', action: 'Answer' },
  failed: { index: 1, person: true, halted: true, next: 'The AI could not finish.', action: 'See why' },
  built: { index: 2, person: true, next: 'The AI is done. Create the preview.', action: 'Create preview' },
  'needs-checks': { index: 3, person: true, next: 'The checks have not started.', action: 'Start checks' },
  checking: { index: 3, next: 'The checks are running.', action: 'Open' },
  'checks-failed': { index: 3, person: true, halted: true, next: 'A check failed.', action: 'See which' },
  ready: { index: 4, person: true, next: 'All checks passed. Look at it, then publish.', action: 'Review' },
}

// A published task has no status any more.
export const trackOf = ({ status }) => ({
  index: STATUS[status]?.index ?? TRACK.length - 1,
  halted: Boolean(STATUS[status]?.halted),
})

function buildBays(active, published) {
  const strips = active.map((task) => {
    const { person, halted, next, action } = STATUS[task.status]
    return { task, next, action, tone: halted ? 'halted' : person ? 'attention' : 'moving' }
  })
  return [
    { id: 'attention', label: 'Needs you', empty: 'Nothing needs you right now.', strips: strips.filter((strip) => strip.tone !== 'moving') },
    { id: 'moving', label: 'Moving on its own', empty: 'No agent is working right now.', strips: strips.filter((strip) => strip.tone === 'moving') },
    {
      id: 'published',
      label: 'Recently published',
      empty: 'Nothing is published yet.',
      strips: published.map((task) => ({ task, next: `On the website since ${formatDay(task.updatedAt)}.`, action: 'See history', tone: 'published' })),
    },
  ]
}

// The automation that really runs on GitHub, by workflow file.
export const WORKERS = [
  { file: 'ai-coder.yml', name: 'AI coder', job: 'Changes the website' },
  { file: 'pr-checks.yml', name: 'Code and security checks', job: 'Tests, Semgrep, Trivy, Gitleaks' },
  { file: 'preview-checks.yml', name: 'Browser tester', job: 'Tests pages in a real browser' },
  { file: 'policy-check.yml', name: 'Policy guard', job: 'Keeps the AI inside the website folder' },
  { file: 'website-deploy.yml', name: 'Website publisher', job: 'Uploads previews and the live site' },
  { file: 'dashboard-deploy.yml', name: 'Dashboard publisher', job: 'Uploads this dashboard' },
  { file: 'release.yml', name: 'Release builder', job: 'Builds and signs the container' },
]

const RESULTS = {
  running: { label: 'Working', tone: 'busy', verb: 'is working on' },
  passed: { label: 'Passed', tone: 'good', verb: 'finished' },
  failed: { label: 'Failed', tone: 'bad', verb: 'failed on' },
  waiting: { label: 'Needs approval', tone: 'warn', verb: 'needs approval on GitHub for' },
}

function resultOf({ status, conclusion }) {
  if (status !== 'completed') return 'running'
  if (conclusion === 'success') return 'passed'
  if (conclusion === 'action_required') return 'waiting'
  // Skipped and cancelled runs did no work.
  return ['skipped', 'cancelled', 'neutral', 'stale'].includes(conclusion) ? null : 'failed'
}

const share = (list) => {
  const passed = list.filter((run) => run.result === 'passed').length
  const finished = passed + list.filter((run) => run.result === 'failed').length
  return { passed, finished, value: finished ? `${Math.round((passed / finished) * 100)}%` : '–' }
}

const isAiPull = (pull) => pull.head.ref.startsWith('agent/feat/')

const formatDay = (at) => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short' })

function formatEventTime(at, now) {
  const date = new Date(at)
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date(now).toDateString() ? time : `${formatDay(at)}, ${time}`
}

function buildEvents({ issues, pulls, runs, now }) {
  const events = []
  const add = (id, kind, actor, number, detail, at) =>
    events.push({ id, kind, actor, ticketId: number ? `#${number}` : null, detail, at, time: formatEventTime(at, now) })

  for (const issue of issues) {
    add(`issue-${issue.number}`, 'control', issue.user?.login ?? 'Someone', issue.number, `created “${issue.title}”`, issue.created_at)
  }
  for (const pull of pulls) {
    // GitHub's list does not say who merged or closed a pull request.
    add(`opened-${pull.number}`, 'control', pull.user?.login ?? 'Someone', pull.number, `opened “${pull.title}”`, pull.created_at)
    if (pull.merged_at) {
      const what = isAiPull(pull) ? 'was published' : 'was merged'
      add(`merged-${pull.number}`, 'control', 'GitHub', pull.number, `“${pull.title}” ${what}`, pull.merged_at)
    } else if (pull.closed_at) {
      add(`closed-${pull.number}`, 'control', 'GitHub', pull.number, `“${pull.title}” was closed without publishing`, pull.closed_at)
    }
  }
  for (const run of runs) {
    const pull = run.event === 'pull_request' && pulls.find((item) => item.head.ref === run.head_branch)
    const at = run.status === 'completed' ? run.updated_at : run.run_started_at
    add(`run-${run.id}`, 'run', run.worker.name, pull ? pull.number : null, `${RESULTS[run.result].verb} “${run.display_title}”`, at)
  }
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 60)
}

/** Turns what GitHub reports into everything the live board shows. Nothing here is made up. */
export function buildLiveBoard({ active, published, issues, pulls, runs }, now = Date.now()) {
  const known = runs.flatMap((run) => {
    const worker = WORKERS.find(({ file }) => run.path?.split('@')[0].endsWith(`/${file}`))
    const result = resultOf(run)
    return worker && result ? [{ ...run, worker, result }] : []
  })
  const runsOf = (...files) => known.filter((run) => files.includes(run.worker.file))

  const workers = WORKERS.map((worker) => {
    const own = runsOf(worker.file)
    const latest = own.reduce((newest, run) => (newest?.id > run.id ? newest : run), null)
    const { label, tone } = latest ? RESULTS[latest.result] : { label: 'No runs yet', tone: 'idle' }
    return { ...worker, label, tone, url: latest?.html_url, ...share(own) }
  })

  const merged = pulls.filter((pull) => pull.merged_at)
  const aiMerged = merged.filter(isAiPull)
  const ai = share(runsOf('ai-coder.yml'))
  const checks = share(runsOf('pr-checks.yml', 'preview-checks.yml', 'policy-check.yml'))
  const uploads = runsOf('website-deploy.yml').filter((run) => run.event !== 'pull_request' && run.result === 'passed')

  return {
    bays: buildBays(active, published),
    workers,
    events: buildEvents({ issues, pulls, runs: known, now }),
    kpis: [
      { label: 'AI success rate', value: ai.value, sub: `${ai.passed} of ${ai.finished} AI runs` },
      { label: 'Checks passed', value: checks.value, sub: `${checks.passed} of ${checks.finished} check runs` },
      { label: 'AI changes published', value: `${aiMerged.length}`, sub: `${merged.length} merged in total` },
      {
        label: 'Time to merge',
        value: formatDuration(median(merged.map((pull) => Date.parse(pull.merged_at) - Date.parse(pull.created_at)))),
        sub: 'median, opened to merged',
      },
      { label: 'Website uploads', value: `${uploads.length}`, sub: 'to the live site' },
    ],
  }
}
