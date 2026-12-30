import { formatDuration, median } from './liveMetrics.js'

export const LIVE_STAGES = [
  { id: 'new', label: 'New' },
  { id: 'build', label: 'AI building' },
  { id: 'preview', label: 'Preview' },
  { id: 'checks', label: 'Checks' },
  { id: 'ready', label: 'Ready' },
  { id: 'published', label: 'Published' },
  { id: 'blocked', label: 'Blocked' },
]

const STAGE_OF = {
  'not-started': 'new',
  working: 'build',
  built: 'preview',
  'needs-checks': 'checks',
  checking: 'checks',
  ready: 'ready',
  question: 'blocked',
  failed: 'blocked',
  'checks-failed': 'blocked',
}

// What a person has to do next. Statuses that are missing here need nobody.
const NEXT_STEP = {
  'not-started': 'Start the AI on this task.',
  question: 'The AI asked you a question.',
  failed: 'The AI could not finish. Open it to see why and try again.',
  built: 'The AI is done. Create the preview.',
  'needs-checks': 'Start the checks.',
  'checks-failed': 'A check failed. Open it to see which one.',
  ready: 'All checks passed. Look at the preview and publish.',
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

function formatEventTime(at, now) {
  const date = new Date(at)
  return date.toDateString() === new Date(now).toDateString()
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' })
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

  const columns = LIVE_STAGES.map((stage) => ({
    ...stage,
    tasks: stage.id === 'published' ? published : active.filter((task) => STAGE_OF[task.status] === stage.id),
  }))

  const workers = WORKERS.map((worker) => {
    const own = runsOf(worker.file)
    const latest = own.reduce((newest, run) => (newest?.id > run.id ? newest : run), null)
    const { label, tone } = latest ? RESULTS[latest.result] : { label: 'No runs yet', tone: 'idle' }
    return { ...worker, label, tone, url: latest?.html_url, ...share(own) }
  })

  const attention = active
    .filter((task) => NEXT_STEP[task.status])
    .map((task) => ({
      key: task.key,
      title: `#${task.number} ${task.title}`,
      detail: NEXT_STEP[task.status],
      severity: STAGE_OF[task.status] === 'blocked' ? 'error' : 'warn',
    }))

  const merged = pulls.filter((pull) => pull.merged_at)
  const aiMerged = merged.filter(isAiPull)
  const ai = share(runsOf('ai-coder.yml'))
  const checks = share(runsOf('pr-checks.yml', 'preview-checks.yml', 'policy-check.yml'))
  const uploads = runsOf('website-deploy.yml').filter((run) => run.event !== 'pull_request' && run.result === 'passed')
  const moving = active.length - attention.length

  return {
    columns,
    workers,
    attention,
    events: buildEvents({ issues, pulls, runs: known, now }),
    kpis: [
      { label: 'Open tasks', value: `${active.length}`, sub: `${moving} moving on their own` },
      { label: 'Need you', value: `${attention.length}`, sub: 'waiting for a person' },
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
