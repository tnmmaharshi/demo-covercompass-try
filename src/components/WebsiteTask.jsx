import { useEffect, useState } from 'react'
import { previewUrl } from '../lib/github.js'
import { SitePreview } from './SitePreview.jsx'

const CHECK_LABEL = { passed: 'Passed', failed: 'Failed', running: 'Running', missing: 'Not started' }

export function WebsiteTask({ task, badge, github, busy, run, onSelect }) {
  const [details, setDetails] = useState(null)
  const [detailError, setDetailError] = useState('')
  const { pull, checks } = task
  const working = task.status === 'working'
  const number = pull?.number
  const sha = pull?.sha

  useEffect(() => {
    if (!number) return undefined
    let current = true
    github.loadPull(number, sha).then(
      (result) => current && (setDetails({ ...result, sha }), setDetailError('')),
      (error) => current && setDetailError(error.message),
    )
    return () => {
      current = false
    }
    // updatedAt changes when the pull request is updated on GitHub.
  }, [github, number, sha, task.updatedAt])

  // Details of an older commit must not decide what can be published.
  const fresh = details?.sha === sha ? details : null
  const canPublish = fresh && !working && checks.state === 'passed' && !fresh.behind && !fresh.conflict

  const ask = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const text = new FormData(form).get('request')
    if (!text.trim()) return
    if (await run((api) => api.askAi(task.number, text), 'Sent to the AI. It usually needs a few minutes.')) form.reset()
  }
  const createPreview = async () => {
    const created = await run(
      (api) => api.openPull({ branch: task.branch, title: task.title, issueNumber: task.number }),
      'Preview requested. It is ready in about a minute, and the checks have started.',
    )
    if (created) onSelect(`pr-${created.number}`)
  }
  const publish = () => {
    const where = task.isWebsite ? 'This puts it on the live website.' : 'This changes the project code on main.'
    if (window.confirm(`Publish “${task.title}”? ${where}`)) {
      const done = task.isWebsite ? 'Published. The live website updates in about a minute.' : 'Merged into main.'
      run((api) => api.publish(number, sha), done)
    }
  }
  const discard = () => {
    if (!window.confirm(`Discard “${task.title}”? It will not be published. You can reopen it on GitHub.`)) return
    run((api) => (pull ? api.closePull(number) : api.closeIssue(task.number)), 'Discarded.')
  }

  let next = task.note
  if (pull && !working) {
    if (fresh?.conflict) next = 'This change conflicts with the live site. Discard it and start the task again.'
    else if (fresh?.behind) next = 'The project has changed since this was made. Update it, then wait for the checks.'
    else if (checks.state === 'passed') next = 'All checks passed. Look at the preview, then publish it.'
    else if (checks.state === 'running') next = 'The checks are running. This takes a few minutes.'
    else if (checks.state === 'missing') next = 'The checks have not run for the newest version yet.'
    else next = 'A check failed. Open it below to see why, or ask the AI to fix it.'
  } else if (task.status === 'not-started') next = 'The AI has not been asked to do this yet.'

  return (
    <section className="ct-card ct-web-task" aria-labelledby="task-heading">
      <div className="ct-web-task-head">
        <h2 id="task-heading">{task.title}</h2>
        {badge}
      </div>
      {next && <p>{next}</p>}
      {pull && task.note && task.note !== next && <p className="ct-web-note">AI: {task.note}</p>}
      {detailError && (
        <p className="ct-web-notice is-bad" role="alert">
          {detailError}
        </p>
      )}

      <div className="ct-web-actions">
        {pull && (
          <button type="button" className="ct-btn is-primary" disabled={busy || !canPublish} onClick={publish}>
            {task.isWebsite ? 'Publish to website' : 'Merge into project'}
          </button>
        )}
        {task.status === 'built' && (
          <button type="button" className="ct-btn is-primary" disabled={busy} onClick={createPreview}>
            Create preview
          </button>
        )}
        {(task.status === 'not-started' || (task.status === 'failed' && !pull)) && (
          <button
            type="button"
            className="ct-btn is-primary"
            disabled={busy}
            onClick={() => run((api) => api.askAi(task.number, 'Please do this task.'), 'The AI is starting.')}
          >
            {task.status === 'failed' ? 'Try again' : 'Start the AI'}
          </button>
        )}
        {fresh?.behind && !fresh.conflict && (
          <button
            type="button"
            className="ct-btn"
            disabled={busy || working}
            onClick={() => run((api) => api.updateBranch(number, sha), 'Updating. The checks and preview start again.')}
          >
            Update
          </button>
        )}
        {pull && !working && !fresh?.behind && checks.state === 'missing' && (
          <button
            type="button"
            className="ct-btn"
            disabled={busy}
            onClick={() => run((api) => api.runChecks(number), 'The checks and the preview are starting.')}
          >
            Run checks and preview
          </button>
        )}
        <a className="ct-btn" href={task.url} target="_blank" rel="noopener noreferrer">
          Open on GitHub
        </a>
        <button type="button" className="ct-btn is-danger" disabled={busy || working} onClick={discard}>
          Discard
        </button>
      </div>

      {pull && task.isWebsite && <SitePreview key={sha} url={previewUrl(number)} title={`Preview of ${task.title}`} />}

      {task.isWebsite && task.status !== 'not-started' && (
        <form className="ct-web-ask" onSubmit={ask}>
          <label htmlFor="ai-request">{task.status === 'question' ? 'Your answer' : 'Ask the AI for a change'}</label>
          <textarea id="ai-request" name="request" rows={2} maxLength={2000} required placeholder="Make the button blue" />
          <button type="submit" className="ct-btn" disabled={busy || working}>
            Send to the AI
          </button>
        </form>
      )}

      {pull && (
        <details open={checks.state === 'failed' || undefined}>
          <summary>
            Checks: {checks.items.filter((item) => item.state === 'passed').length} of {checks.items.length} passed
          </summary>
          <ul className="ct-web-checks">
            {checks.items.map((item) => (
              <li key={item.name} className={`is-${item.state}`}>
                {item.url ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.name}
                  </a>
                ) : (
                  item.name
                )}
                <strong>{CHECK_LABEL[item.state]}</strong>
              </li>
            ))}
          </ul>
        </details>
      )}
      {fresh && (
        <details>
          <summary>
            Changed files: {fresh.files.length}
          </summary>
          {fresh.files.map((file) => (
            <div key={file.filename} className="ct-web-file">
              <h3>
                {file.filename}{' '}
                <small>
                  {file.additions} added, {file.deletions} removed
                </small>
              </h3>
              {file.patch ? (
                <pre tabIndex={0} aria-label={`Changes in ${file.filename}`}>
                  {file.patch.split('\n').map((line, index) => (
                    <span key={index} className={{ '+': 'is-added', '-': 'is-removed' }[line[0]]}>
                      {line}
                      {'\n'}
                    </span>
                  ))}
                </pre>
              ) : (
                <p>This file is too large or not text. Open it on GitHub.</p>
              )}
            </div>
          ))}
        </details>
      )}
    </section>
  )
}
