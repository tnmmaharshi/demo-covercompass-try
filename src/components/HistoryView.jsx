import { useEffect, useMemo, useState } from 'react'
import { buildHistory, buildTimeline } from '../lib/history.js'
import { ChangedFiles } from './ChangedFiles.jsx'
import { GitHubBar } from './GitHubBar.jsx'

const formatDate = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

function Outcome({ entry }) {
  const [label, tone] = {
    published: [entry.isWebsite ? 'Published' : 'Merged', 'good'],
    discarded: ['Not published', 'bad'],
    closed: ['Closed', 'idle'],
  }[entry.outcome]
  return <span className={`ct-web-status is-${tone}`}>{label}</span>
}

function HistoryDetails({ entry, github }) {
  const [details, setDetails] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    github.loadHistoryDetails(entry).then(
      (result) => current && (setDetails(result), setError('')),
      (problem) => current && setError(problem.message),
    )
    return () => {
      current = false
    }
  }, [github, entry])

  return (
    <section className="ct-card ct-web-task" aria-labelledby="history-task-heading">
      <div className="ct-web-task-head">
        <h2 id="history-task-heading">{entry.title}</h2>
        <Outcome entry={entry} />
      </div>
      <div>
        <h3>What was asked</h3>
        <p className="ct-history-text">{entry.request || entry.title}</p>
      </div>
      {error && (
        <p className="ct-web-notice is-bad" role="alert">
          {error}
        </p>
      )}
      {!details && !error && <p className="ct-web-empty">Loading from GitHub…</p>}
      {details && (
        <>
          <div>
            <h3>What happened</h3>
            <ol className="ct-history-steps">
              {buildTimeline(entry, details.comments).map((step, index) => (
                <li key={index}>
                  <small>
                    <time dateTime={step.at}>{formatDate(step.at)}</time>
                  </small>
                  <p className="ct-history-text">
                    <strong>{step.who}:</strong> {step.text}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          {details.files.map(({ number, files }) => (
            <ChangedFiles key={number} title={`Changed files in #${number}`} files={files} />
          ))}
        </>
      )}
      <div className="ct-web-actions">
        {entry.issueNumber && (
          <a className="ct-btn" href={entry.url} target="_blank" rel="noopener noreferrer">
            Open task #{entry.number} on GitHub
          </a>
        )}
        {entry.pulls.map((pull) => (
          <a key={pull.number} className="ct-btn" href={pull.url} target="_blank" rel="noopener noreferrer">
            Open pull request #{pull.number} on GitHub
          </a>
        ))}
      </div>
    </section>
  )
}

export function HistoryView({ site, selectedKey, onSelect }) {
  const { token, github, data } = site
  const [records, setRecords] = useState(null)
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(false)

  // The full history is read again only when something was opened, closed or merged.
  const version = data && [...data.issues, ...data.pulls].map((item) => `${item.number}${item.state}`).join()
  useEffect(() => {
    if (!version) return undefined
    let current = true
    github.loadHistory().then(
      (result) => current && (setRecords(result), setError('')),
      (problem) => current && setError(problem.message),
    )
    return () => {
      current = false
    }
  }, [github, version])

  const activeKeys = data?.active.map((task) => task.key).join()
  const entries = useMemo(
    () => (records ? buildHistory(records, new Set(activeKeys?.split(','))) : []),
    [records, activeKeys],
  )
  const selected = entries.find((entry) => entry.key === selectedKey)
  const visible = entries.filter((entry) => showAll || entry.isWebsite || entry === selected)

  return (
    <div className="ct-web">
      <GitHubBar site={site} title="History">
        Every finished task stays here, published or not. GitHub keeps the records.
      </GitHubBar>
      {error && (
        <p className="ct-web-notice is-bad" role="alert">
          {error}
        </p>
      )}
      {token && !records && !error && !site.loadError && <p className="ct-web-empty">Loading from GitHub…</p>}
      {token && records && (
        <div className="ct-web-grid">
          <section className="ct-card" aria-labelledby="history-heading">
            <h2 id="history-heading">Finished tasks ({visible.length})</h2>
            <label className="ct-history-filter">
              <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
              Also show project code
            </label>
            {visible.length === 0 && <p className="ct-web-empty">Nothing is finished yet.</p>}
            <ul className="ct-web-list ct-history-list">
              {visible.map((entry) => (
                <li key={entry.key}>
                  <button type="button" aria-pressed={entry === selected} onClick={() => onSelect(entry.key)}>
                    <strong>{entry.title}</strong>
                    <Outcome entry={entry} />
                    <small>
                      #{entry.number}, {entry.isWebsite ? 'website' : 'project code'}, {formatDate(entry.endedAt)}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {selected ? (
            <HistoryDetails key={selected.key} entry={selected} github={github} />
          ) : (
            <section className="ct-card">
              <p className="ct-web-empty">Select a task to see what was asked, what the AI did and which files changed.</p>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
