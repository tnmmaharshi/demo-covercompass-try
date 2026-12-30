import { useCallback, useEffect, useMemo, useState } from 'react'
import { LIVE_URL, REPO, createGitHub } from '../lib/github.js'
import { forgetToken, readToken, saveToken } from '../lib/tokenStore.js'
import { ConnectDialog } from './ConnectDialog.jsx'
import { SitePreview } from './SitePreview.jsx'
import { WebsiteTask } from './WebsiteTask.jsx'
import { WebsiteTaskDialog } from './WebsiteTaskDialog.jsx'

const REFRESH_MS = 20_000
const STATUS = {
  working: ['AI working', 'busy'],
  question: ['Needs your answer', 'warn'],
  failed: ['AI could not finish', 'bad'],
  built: ['Ready to preview', 'warn'],
  checking: ['Checking', 'busy'],
  'needs-checks': ['Checks not started', 'warn'],
  'checks-failed': ['Checks failed', 'bad'],
  ready: ['Ready to publish', 'good'],
  'not-started': ['Not started', 'idle'],
}

function StatusBadge({ task: { status, isWebsite } }) {
  const [label, tone] = STATUS[status]
  return (
    <span className={`ct-web-status is-${tone}`}>
      {status === 'ready' && !isWebsite ? 'Ready to merge' : label}
    </span>
  )
}

export function WebsiteView() {
  const [token, setToken] = useState(() => readToken())
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [selectedKey, setSelectedKey] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const github = useMemo(() => createGitHub({ token }), [token])

  const refresh = useCallback(async () => {
    if (!token) return
    try {
      setData(await github.loadTasks())
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    }
  }, [github, token])

  useEffect(() => {
    let stopped = false
    let timer
    const load = async () => {
      if (!document.hidden) await refresh()
      if (!stopped) timer = setTimeout(load, REFRESH_MS)
    }
    if (token) timer = setTimeout(load, 0)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [refresh, token])

  const connect = (value, remember) => {
    saveToken(value, remember)
    setToken(value)
    setDialog(null)
    setMessage({ text: 'GitHub is connected.' })
  }
  const disconnect = () => {
    forgetToken()
    setToken('')
    setData(null)
    setLoadError('')
    setSelectedKey(null)
    setMessage({ text: 'GitHub is disconnected and the token is removed from this browser.' })
  }

  /** Runs one action, says how it went, and reloads the list. */
  const run = async (action, done) => {
    if (!token) {
      setDialog('connect')
      return false
    }
    setBusy(true)
    setMessage(null)
    try {
      const result = await action(github)
      setMessage({ text: done })
      await refresh()
      return result ?? true
    } catch (error) {
      setMessage({ text: error.message, bad: true })
      return false
    } finally {
      setBusy(false)
    }
  }

  const startTask = async (task) => {
    setDialog(null)
    const issue = await run((api) => api.startTask(task), 'Task created. The AI usually needs a few minutes.')
    if (issue) setSelectedKey(`issue-${issue.number}`)
  }

  const active = data?.active ?? []
  const selected = active.find((task) => task.key === selectedKey) ?? null

  return (
    <div className="ct-web">
      <section className="ct-card ct-web-top" aria-labelledby="website-heading">
        <div>
          <h2 id="website-heading">Your website</h2>
          <p>
            <a href={LIVE_URL} target="_blank" rel="noopener noreferrer">
              {new URL(LIVE_URL).host}
            </a>{' '}
            is controlled by{' '}
            <a href={`https://github.com/${REPO}`} target="_blank" rel="noopener noreferrer">
              {REPO}
            </a>
            . Everything on this tab is real.
          </p>
        </div>
        <div className="ct-web-actions">
          {token && (
            <button type="button" className="ct-btn" onClick={refresh}>
              Refresh
            </button>
          )}
          {token ? (
            <button type="button" className="ct-btn" onClick={disconnect}>
              Disconnect GitHub
            </button>
          ) : (
            <button type="button" className="ct-btn" onClick={() => setDialog('connect')}>
              Connect GitHub
            </button>
          )}
          <button type="button" className="ct-btn is-primary" onClick={() => setDialog(token ? 'task' : 'connect')}>
            New website task
          </button>
        </div>
      </section>

      {!token && (
        <p className="ct-web-notice">
          The project is private. Connect GitHub to see the tasks, start new ones and publish.
        </p>
      )}
      {loadError && (
        <p className="ct-web-notice is-bad" role="alert">
          {loadError}
        </p>
      )}
      <p className={`ct-web-message ${message?.bad ? 'is-bad' : ''}`} role="status">
        {busy ? 'Working…' : message?.text}
      </p>

      <div className="ct-web-grid">
        <section className="ct-card" aria-labelledby="tasks-heading">
          <h2 id="tasks-heading">Tasks</h2>
          {token && !data && !loadError && <p className="ct-web-empty">Loading from GitHub…</p>}
          {data && active.length === 0 && (
            <p className="ct-web-empty">No open tasks. Start one with “New website task”.</p>
          )}
          <ul className="ct-web-list">
            <li>
              <button type="button" aria-pressed={!selected} onClick={() => setSelectedKey(null)}>
                <strong>Live website</strong>
                <span className="ct-web-status is-good">Online</span>
              </button>
            </li>
            {active.map((task) => (
              <li key={task.key}>
                <button type="button" aria-pressed={task === selected} onClick={() => setSelectedKey(task.key)}>
                  <strong>{task.title}</strong>
                  <StatusBadge task={task} />
                  <small>
                    #{task.number}, {task.isWebsite ? 'website' : 'project code'},{' '}
                    {new Date(task.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </small>
                </button>
              </li>
            ))}
          </ul>
          {data?.published.length > 0 && (
            <>
              <h3>Recently published</h3>
              <ul className="ct-web-published">
                {data.published.map((item) => (
                  <li key={item.key}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.title}
                    </a>{' '}
                    <small>{new Date(item.updatedAt).toLocaleDateString([], { dateStyle: 'medium' })}</small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {selected ? (
          <WebsiteTask
            key={selected.key}
            task={selected}
            badge={<StatusBadge task={selected} />}
            github={github}
            busy={busy}
            run={run}
            onSelect={setSelectedKey}
          />
        ) : (
          <section className="ct-card" aria-labelledby="live-heading">
            <h2 id="live-heading">Live website</h2>
            <SitePreview url={LIVE_URL} title="Live website" />
          </section>
        )}
      </div>

      {dialog === 'connect' && <ConnectDialog onConnect={connect} onClose={() => setDialog(null)} />}
      {dialog === 'task' && <WebsiteTaskDialog onCreate={startTask} onClose={() => setDialog(null)} />}
    </div>
  )
}
