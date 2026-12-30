import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { FREE_MODELS, askFreeModel } from '../../scripts/ai-coder/openrouter.mjs'
import { parseAnswer, readWebsite } from '../../scripts/ai-coder/website.mjs'

const key = 'sk-or-test'
const ok = (content) => [200, { choices: [{ message: { content }, finish_reason: 'stop' }] }]
const fail = (code, message) => [code, { error: { code, message } }]
const ask = (answers, options) => {
  const queue = [...answers]
  const fetch = async () => {
    const [status, body] = queue.shift()
    return new Response(JSON.stringify(body), { status })
  }
  return askFreeModel({ key, messages: [], fetch, pause: async () => {}, ...options })
}

describe('OpenRouter client', () => {
  it('uses only free models and tries the preferred one first', async () => {
    for (const model of FREE_MODELS) assert.match(model, /:free$/)
    assert.equal((await ask([ok('hi')], { preferred: 'a/b:free' })).model, 'a/b:free')
  })

  it('skips busy, empty and cut-off answers', async () => {
    const cutOff = [200, { choices: [{ message: { content: 'half' }, finish_reason: 'length' }] }]
    assert.deepEqual(await ask([fail(429, 'busy'), ok(''), cutOff, ok('hi')]), { model: FREE_MODELS[3], text: 'hi' })
  })

  it('waits longer each time for busy models, and gives up after three rounds', async () => {
    const busy = FREE_MODELS.map(() => fail(429, 'busy for user_abc123'))
    const pauses = []
    const pause = async (ms) => pauses.push(ms)
    assert.equal((await ask([...busy, ...busy, ok('hi')], { pause })).model, FREE_MODELS[0])
    assert.deepEqual(pauses, [60_000, 180_000])
    await assert.rejects(ask([...busy, ...busy, ...busy]), (e) => /Try again later/.test(e.message) && !e.message.includes('abc123'))
  })

  it('asks again only the models that were busy', async () => {
    const answers = FREE_MODELS.map((_, index) => (index === 1 ? fail(429, 'busy') : ok('')))
    assert.equal((await ask([...answers, ok('hi')])).model, FREE_MODELS[1])
    await assert.rejects(ask(FREE_MODELS.map(() => ok(''))), /No free model answered.*empty answer/)
  })

  it('explains problems that only a person can fix, without showing the key', async () => {
    await assert.rejects(ask([], { key: '' }), /is missing/)
    await assert.rejects(ask([], { key: 'wrong-value' }), (e) => /not an OpenRouter key/.test(e.message) && !e.message.includes('wrong-value'))
    await assert.rejects(ask([], { key: `${key}\n` }), /extra lines/)
    await assert.rejects(ask([fail(401, 'User not found.')]), /rejected.*User not found/)
    await assert.rejects(ask([fail(429, 'Rate limit exceeded: free-models-per-day')]), /used up/)
    await assert.rejects(ask(FREE_MODELS.map(() => fail(404, 'No endpoints found matching your data policy'))), /settings\/privacy/)
  })
})

describe('AI answers', () => {
  it('reads files and the summary, even when a page uses <summary>', () => {
    const page = '<details><summary>More</summary></details>'
    const answer = parseAnswer(`<file path="website/a.html">\n${page}\n</file>\n<summary>Added a page.</summary>`)
    assert.deepEqual(answer, { files: [{ file: 'website/a.html', content: `${page}\n` }], summary: 'Added a page.' })
    assert.equal(parseAnswer('<question>Which page?</question>').question, 'Which page?')
    assert.throws(() => parseAnswer('Sure, I can help!'), /no <file/)
  })

  it('refuses every path that is not a website text file', () => {
    const bad = ['src/App.jsx', 'website/../CLAUDE.md', '/etc/passwd.html', 'website/netlify.toml', 'website/_redirects', 'website/.env.js', 'website/a/../../b.html', 'website//a.html', 'website\\a.html']
    for (const file of bad) assert.throws(() => parseAnswer(`<file path="${file}">\nhello\n</file>`), /not allowed/, file)
    for (const { file } of readWebsite()) assert.doesNotThrow(() => parseAnswer(`<file path="${file}">\nhello\n</file>`), file)
  })
})

describe('AI coder run', () => {
  // Runs the real script in a temporary repository, with GitHub and OpenRouter replaced.
  function run(answers, event, head) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-coder-'))
    const repo = path.join(dir, 'repo')
    const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    fs.mkdirSync(path.join(repo, 'website'), { recursive: true })
    fs.writeFileSync(path.join(repo, 'website/index.html'), '<h1>Old</h1>\n')
    fs.writeFileSync(path.join(repo, 'check.cjs'), "if (/bad/.test(require('fs').readFileSync('website/index.html'))) { console.error('error: bad word'); process.exit(1) }")
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ scripts: { lint: 'node check.cjs', test: 'node check.cjs' } }))
    execFileSync('git', ['init', '-q', '--bare', path.join(dir, 'origin.git')])
    git('init', '-q', '-b', 'main')
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@example.com')
    git('config', 'commit.gpgsign', 'false')
    git('add', '.')
    git('commit', '-qm', 'start')
    git('remote', 'add', 'origin', path.join(dir, 'origin.git'))
    git('push', '-q', 'origin', 'main')
    if (head) git('push', '-q', 'origin', `main:${head.ref}`)

    fs.writeFileSync(path.join(dir, 'event.json'), JSON.stringify({ repository: { default_branch: 'main' }, ...event }))
    fs.writeFileSync(path.join(dir, 'answers.json'), JSON.stringify(answers))
    fs.writeFileSync(
      path.join(dir, 'fetch.mjs'),
      `import fs from 'node:fs'
const answers = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(dir, 'answers.json'))}))
globalThis.fetch = async (url, { method, body }) => {
  if (String(url).startsWith('https://openrouter.ai/')) {
    const [status, answer] = answers.shift()
    return new Response(JSON.stringify(answer), { status })
  }
  if (method === 'GET') return new Response(${JSON.stringify(JSON.stringify({ head }))})
  fs.appendFileSync(${JSON.stringify(path.join(dir, 'comments'))}, JSON.stringify({ method, url, ...JSON.parse(body) }) + '\\n')
  return new Response('{"id":7}')
}`,
    )
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['--import', path.join(dir, 'fetch.mjs'), fileURLToPath(new URL('../../scripts/ai-coder/run.mjs', import.meta.url))],
      {
        cwd: repo,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, HOME: dir, GITHUB_EVENT_PATH: path.join(dir, 'event.json'), GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', GITHUB_RUN_ID: '99', OPENROUTER_API_KEY: key },
      },
    )
    const comments = fs.existsSync(path.join(dir, 'comments')) ? fs.readFileSync(path.join(dir, 'comments'), 'utf8').trim().split('\n').map(JSON.parse) : []
    const branches = git('ls-remote', '--heads', 'origin').split('\n').map((line) => line.split('refs/heads/')[1])
    const show = (ref) => execFileSync('git', ['--git-dir', path.join(dir, 'origin.git'), 'show', ref], { encoding: 'utf8' })
    const result = { status, output: stdout + stderr, comments, branches, page: branches.includes('agent/feat/issue-5-99') && show('agent/feat/issue-5-99:website/index.html') }
    fs.rmSync(dir, { recursive: true, force: true })
    return result
  }
  const issue = { number: 5, title: 'New heading', body: '/ai\n\nChange the heading' }
  const page = (heading) => ok(`<summary>Changed the heading for @someone.</summary>\n<file path="website/index.html">\n<h1>${heading}</h1>\n</file>`)

  it('corrects a failed check, pushes a branch and links to the pull request', () => {
    const { status, output, comments, branches, page: pushed } = run([page('bad'), page('New')], { issue })
    assert.equal(status, 0, output)
    assert.deepEqual(branches, ['agent/feat/issue-5-99', 'main'])
    assert.equal(pushed, '<h1>New</h1>\n')
    assert.equal(comments[0].method, 'POST')
    assert.match(comments.at(-1).body, /compare\/main\.\.\.agent\/feat\/issue-5-99\?.*Closes/)
    assert.doesNotMatch(comments.at(-1).body, /@someone/)
  })

  it('pushes nothing and says why when it cannot finish', () => {
    const failed = run([page('bad'), page('bad'), page('bad')], { issue })
    assert.equal(failed.status, 1)
    assert.deepEqual(failed.branches, ['main'])
    assert.match(failed.comments.at(-1).body, /did not work.*bad word/s)

    const rejected = run([fail(401, 'User not found.')], { issue })
    assert.match(rejected.comments.at(-1).body, /Create a new key/)
    assert.match(rejected.output, /::error title=AI coder stopped::/)
  })

  it('updates its own pull request and refuses others', () => {
    const event = { issue: { ...issue, body: 'Closes #5', pull_request: {} }, comment: { body: '/ai make it New' } }
    const own = run([page('New')], event, { ref: 'agent/feat/issue-5-99', repo: { full_name: 'o/r' } })
    assert.equal(own.status, 0, own.output)
    assert.equal(own.page, '<h1>New</h1>\n')
    assert.match(own.comments.at(-1).body, /Reopen pull request/)

    const other = run([], event, { ref: 'feature', repo: { full_name: 'o/r' } })
    assert.equal(other.status, 1)
    assert.match(other.comments.at(-1).body, /not made by the AI coder/)
  })

  it('asks when the request is unclear, and ignores other comments', () => {
    const asked = run([ok('<question>Which page?</question>')], { issue })
    assert.equal(asked.status, 0)
    assert.deepEqual(asked.branches, ['main'])
    assert.match(asked.comments.at(-1).body, /Which page\?/)
    assert.deepEqual(run([], { issue, comment: { body: 'Thanks /ai' } }).comments, [])
  })
})

describe('AI coder workflow', () => {
  it('uses OpenRouter only and starts only for people with write access', () => {
    const workflow = fs.readFileSync(new URL('../../.github/workflows/ai-coder.yml', import.meta.url), 'utf8')
    assert.deepEqual([...workflow.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]), ['OPENROUTER_API_KEY'])
    assert.doesNotMatch(workflow, /claude|anthropic/i)
    assert.equal(workflow.match(/"OWNER", "MEMBER", "COLLABORATOR"/g).length, 2)
  })
})
