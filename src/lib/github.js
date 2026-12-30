// The one repository and site this dashboard controls.
export const REPO = 'tnmmaharshi/demo-covercompass-try'
export const LIVE_URL = 'https://slow-puncture-cycles-demo.netlify.app'
export const previewUrl = (number) => `https://deploy-preview-${number}--slow-puncture-cycles-demo.netlify.app`

const API = `https://api.github.com/repos/${REPO}`
const BRANCH = 'main'

export const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?' +
  new URLSearchParams({
    name: 'Website dashboard',
    description: `Controls ${REPO} from the dashboard`,
    contents: 'write',
    issues: 'write',
    pull_requests: 'write',
    actions: 'read',
  })

function explain(status, message, response) {
  if (status === 401) return 'GitHub did not accept the token. It may have expired. Connect again with a new one.'
  if (response.headers.get('x-ratelimit-remaining') === '0') {
    return 'GitHub allows only 60 requests an hour without a token. Connect GitHub, or try again later.'
  }
  if (status === 403) return `The token is not allowed to do this. Check its permissions. (${message})`
  return `GitHub answered: ${message}`
}

/** Talks to the GitHub API. Reading works without a token because the repository is public. */
export function createGitHub({ token = '', fetch = (...args) => globalThis.fetch(...args) } = {}) {
  async function request(method, path, body, auth = token) {
    let response
    try {
      response = await fetch(`${API}${path}`, {
        method,
        // Always ask GitHub; unchanged answers are cheap and do not count towards the limit.
        cache: 'no-cache',
        headers: { accept: 'application/vnd.github+json', ...(auth && { authorization: `Bearer ${auth}` }) },
        body: body && JSON.stringify(body),
      })
    } catch {
      throw new Error('GitHub cannot be reached. Check your internet connection.')
    }
    if (response.ok) return response.status === 204 ? null : response.json()
    // Fine-grained tokens cannot read check results, although anyone can on a public repository.
    if (method === 'GET' && auth && response.status === 403) return request(method, path, body, '')
    const { message = `error ${response.status}` } = await response.json().catch(() => ({}))
    throw Object.assign(new Error(explain(response.status, message, response)), { status: response.status })
  }
  const get = (path) => request('GET', path)

  const comments = (number) => get(`/issues/${number}/comments?per_page=100`)
  const checkRuns = async (sha) => (await get(`/commits/${sha}/check-runs?per_page=100`)).check_runs
  async function requiredChecks() {
    const rules = await get(`/rules/branches/${BRANCH}`)
    return rules
      .filter((rule) => rule.type === 'required_status_checks')
      .flatMap((rule) => rule.parameters.required_status_checks.map((check) => check.context))
  }

  return {
    async loadTasks(now = Date.now()) {
      const [issues, pulls, required] = await Promise.all([
        get('/issues?state=open&per_page=30'),
        get('/pulls?state=all&sort=updated&direction=desc&per_page=50'),
        requiredChecks(),
      ])
      const openPulls = pulls.filter((pull) => pull.state === 'open')
      const openIssues = issues.filter((issue) => !issue.pull_request)
      const [pullData, issueData] = await Promise.all([
        Promise.all(
          openPulls.map(async (pull) => {
            const [runs, thread] = await Promise.all([checkRuns(pull.head.sha), comments(pull.number)])
            return { pull, checks: summarizeChecks(runs, required, pull.head.ref), comments: thread }
          }),
        ),
        Promise.all(
          openIssues.map(async (issue) => ({ issue, comments: issue.comments ? await comments(issue.number) : [] })),
        ),
      ])
      return buildTasks({ pullData, issueData, pulls, now })
    },

    async loadPull(number, sha) {
      const [pull, files, compare] = await Promise.all([
        get(`/pulls/${number}`),
        get(`/pulls/${number}/files?per_page=100`),
        get(`/compare/${BRANCH}...${sha}`),
      ])
      return {
        files: files.map(({ filename, status, additions, deletions, patch }) => ({ filename, status, additions, deletions, patch })),
        conflict: pull.mergeable === false,
        behind: compare.behind_by > 0,
      }
    },

    startTask: ({ title, details }) =>
      request('POST', '/issues', { title: title.trim(), body: `/ai\n\n${details.trim() || title.trim()}` }),
    askAi: (number, text) => request('POST', `/issues/${number}/comments`, { body: `/ai ${text.trim()}` }),
    openPull: ({ branch, title, issueNumber }) =>
      request('POST', '/pulls', { head: branch, base: BRANCH, title, body: `Closes #${issueNumber}` }),
    updateBranch: (number, sha) => request('PUT', `/pulls/${number}/update-branch`, { expected_head_sha: sha }),
    closePull: (number) => request('PATCH', `/pulls/${number}`, { state: 'closed' }),
    closeIssue: (number) => request('PATCH', `/issues/${number}`, { state: 'closed' }),

    /** GitHub does not check commits pushed by the AI's own token. Reopening as a person starts the checks. */
    async runChecks(number) {
      await request('PATCH', `/pulls/${number}`, { state: 'closed' })
      await request('PATCH', `/pulls/${number}`, { state: 'open' })
    },

    /**
     * Merges exactly the commit the person looked at. The rules are checked again here, because an
     * owner's token may be allowed to skip them.
     */
    async publish(number, sha) {
      const pull = await get(`/pulls/${number}`)
      if (pull.state !== 'open') throw new Error('This change is already closed.')
      if (pull.head.sha !== sha) throw new Error('This change was updated after you opened it. Look at it again first.')
      if (pull.mergeable === false) throw new Error('This change conflicts with the live site. Ask the AI to make it again.')
      const [runs, required, compare] = await Promise.all([checkRuns(sha), requiredChecks(), get(`/compare/${BRANCH}...${sha}`)])
      if (summarizeChecks(runs, required, pull.head.ref).state !== 'passed') throw new Error('The checks have not all passed yet.')
      if (compare.behind_by > 0) throw new Error('This change needs the newest version of the project first. Select "Update".')
      return request('PUT', `/pulls/${number}/merge`, { sha, merge_method: 'squash' })
    },
  }
}

const AI_BRANCH = /^agent\/feat\//
const PASSED = new Set(['success', 'neutral', 'skipped'])

/** Combines GitHub's check results into one state. A required check that never ran counts as missing. */
export function summarizeChecks(runs, required, branch = '') {
  const names = [...required]
  if (AI_BRANCH.test(branch)) names.push('Agent Changes Only the Website')
  // Without rules to read, every check that ran must pass.
  const wanted = names.length ? names : runs.map((run) => run.name)
  const items = wanted.map((name) => {
    const run = runs.filter((item) => item.name === name).sort((a, b) => b.id - a.id)[0]
    if (!run) return { name, state: 'missing' }
    const state = run.status !== 'completed' ? 'running' : PASSED.has(run.conclusion) ? 'passed' : 'failed'
    return { name, state, url: run.html_url }
  })
  const has = (state) => items.some((item) => item.state === state)
  const state = has('failed') ? 'failed' : has('running') ? 'running' : has('missing') || !items.length ? 'missing' : 'passed'
  return { state, items }
}

const plain = (text) => text.replace(/\*\*|`/g, '').replace(/\u200b/g, '').trim()

/** Finds out what the AI is doing from the conversation on an issue or pull request. */
export function readAiState(opening, comments, now) {
  let ai = null
  const asked = (at) => ({ state: 'working', text: 'The AI is starting.', at, limit: 10 })
  if (/^\s*\/ai\b/i.test(opening?.body ?? '')) ai = asked(opening.created_at)
  for (const { user, body, created_at: at } of comments) {
    if (user.login !== 'github-actions[bot]') {
      if (/^\s*\/ai\b/i.test(body)) ai = asked(at)
    } else if (body.startsWith('Working on it')) {
      ai = { state: 'working', text: 'The AI is changing the website.', at, limit: 50 }
    } else if (body.startsWith('**Done.**')) {
      const branch = body.match(/\/compare\/[^\s?]*?\.\.\.([\w./-]+)\?/)?.[1]
      ai = { state: 'done', text: plain(body.slice(9).split('\n\n')[0]), at, branch }
    } else if (body.startsWith('**This did not work.**')) {
      ai = { state: 'failed', text: plain(body.slice(22).split('\n\nTo try again')[0]), at }
    } else if (body.startsWith('**I need more information:**')) {
      ai = { state: 'question', text: plain(body.slice(28).split('\n\nAnswer in')[0]), at }
    }
  }
  if (ai?.state === 'working' && now - Date.parse(ai.at) > ai.limit * 60_000) {
    return { state: 'failed', text: 'The AI stopped without an answer.', at: ai.at }
  }
  return ai
}

const CHECK_STATUS = { passed: 'ready', running: 'checking', failed: 'checks-failed', missing: 'needs-checks' }

/** Turns issues and pull requests into one list of tasks, newest first. */
export function buildTasks({ pullData, issueData, pulls, now }) {
  const usedBranches = new Set(pulls.map((pull) => pull.head.ref))
  const fromPulls = pullData.map(({ pull, checks, comments }) => {
    const ai = readAiState(null, comments, now)
    const busy = ai && ai.state !== 'done'
    return {
      key: `pr-${pull.number}`,
      number: pull.number,
      title: pull.title,
      url: pull.html_url,
      updatedAt: pull.updated_at,
      status: busy ? ai.state : CHECK_STATUS[checks.state],
      note: ai?.text,
      isWebsite: AI_BRANCH.test(pull.head.ref),
      pull: { number: pull.number, sha: pull.head.sha, branch: pull.head.ref },
      checks,
    }
  })
  const fromIssues = issueData.flatMap(({ issue, comments }) => {
    const ai = readAiState(issue, comments, now)
    // Once a pull request exists for the AI's branch, that is the task.
    if (ai?.state === 'done' && usedBranches.has(ai.branch)) return []
    return {
      key: `issue-${issue.number}`,
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      updatedAt: issue.updated_at,
      status: !ai ? 'not-started' : ai.state === 'done' ? 'built' : ai.state,
      note: ai?.text,
      isWebsite: true,
      branch: ai?.branch,
    }
  })
  const newestFirst = (a, b) => b.updatedAt.localeCompare(a.updatedAt)
  return {
    active: [...fromPulls, ...fromIssues].sort(newestFirst),
    published: pulls
      .filter((pull) => pull.merged_at && AI_BRANCH.test(pull.head.ref))
      .map((pull) => ({ key: `pr-${pull.number}`, number: pull.number, title: pull.title, url: pull.html_url, updatedAt: pull.merged_at }))
      .sort(newestFirst)
      .slice(0, 5),
  }
}
