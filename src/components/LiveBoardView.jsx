import { useMemo } from 'react'
import { REPO } from '../lib/github.js'
import { workKey } from '../lib/history.js'
import { buildLiveBoard } from '../lib/liveBoard.js'
import { ActivityPanel } from './ActivityPanel.jsx'
import { GitHubBar } from './GitHubBar.jsx'
import { StatusBadge } from './StatusBadge.jsx'

export function LiveBoardView({ site, onOpenTask, onOpenHistory }) {
  const { token, data, loadError } = site
  const board = useMemo(() => data && buildLiveBoard(data), [data])

  const openNumber = (id) => {
    const task = data.active.find((item) => `#${item.number}` === id)
    if (task) onOpenTask(task.key)
    // GitHub forwards this address when the number is a pull request.
    else window.open(`https://github.com/${REPO}/issues/${id.slice(1)}`, '_blank', 'noopener')
  }

  return (
    <div className="ct-web ct-live">
      <GitHubBar site={site} title="Live board">
        Your real tasks and the real automation on GitHub. It refreshes every 20 seconds.
      </GitHubBar>

      {token && !data && !loadError && <p className="ct-web-empty">Loading from GitHub…</p>}
      {board && (
        <>
          <section className="ct-kpi-strip" aria-label="Live figures">
            {board.kpis.map((card) => (
              <article key={card.label} className="ct-kpi-card">
                <div className="ct-kpi-label">{card.label}</div>
                <div className="ct-kpi-value">{card.value}</div>
                <div className="ct-kpi-sub">{card.sub}</div>
              </article>
            ))}
          </section>
          <p className="ct-scope-note">
            Counted from the latest 100 runs and 50 pull requests on GitHub.
          </p>

          <section className="ct-panel" aria-labelledby="live-board-heading">
            <div className="ct-panel-head">
              <h2 id="live-board-heading">Tasks by stage</h2>
              <span className="ct-panel-meta">Select a task to open it</span>
            </div>
            <div className="ct-board-grid">
              {board.columns.map((column) => (
                <div key={column.id} className={`ct-column ${column.id === 'blocked' ? 'is-blocked-col' : ''}`}>
                  <div className="ct-col-head">
                    <h3 className="ct-col-title">{column.label}</h3>
                    <span className={`ct-col-count ${column.id === 'blocked' ? 'is-danger' : ''}`}>
                      {column.tasks.length}
                    </span>
                  </div>
                  <div className="ct-col-cards">
                    {column.tasks.length === 0 && <div className="ct-col-empty">No tasks</div>}
                    {column.tasks.map((task) =>
                      column.id === 'published' ? (
                        <button key={task.key} type="button" className="ct-ticket-card" onClick={() => onOpenHistory(workKey(task.pull))}>
                          <span className="ct-ticket-id">#{task.number}</span>
                          <span className="ct-live-title">{task.title}</span>
                        </button>
                      ) : (
                        <button key={task.key} type="button" className="ct-ticket-card" onClick={() => onOpenTask(task.key)}>
                          <span className="ct-ticket-id">#{task.number}</span>
                          <span className="ct-live-title">{task.title}</span>
                          <StatusBadge task={task} />
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="ct-live-grid">
            <section className="ct-panel" aria-labelledby="workers-heading">
              <div className="ct-panel-head">
                <h2 id="workers-heading">Agents and checks</h2>
                <span className="ct-panel-meta">newest run</span>
              </div>
              <ul className="ct-worker-list">
                {board.workers.map((worker) => (
                  <li key={worker.file}>
                    <span>
                      {worker.url ? (
                        <a href={worker.url} target="_blank" rel="noopener noreferrer">
                          {worker.name}
                        </a>
                      ) : (
                        <strong>{worker.name}</strong>
                      )}
                      <small>
                        {worker.job}
                        {worker.finished > 0 && `. ${worker.passed} of ${worker.finished} runs passed`}
                      </small>
                    </span>
                    <span className={`ct-web-status is-${worker.tone}`}>{worker.label}</span>
                  </li>
                ))}
              </ul>
            </section>

            <ActivityPanel events={board.events} onOpenTicket={openNumber} />

            <section className="ct-panel" aria-labelledby="attention-heading">
              <div className="ct-panel-head">
                <h2 id="attention-heading">Needs you</h2>
                <span className="ct-panel-meta">{board.attention.length} open</span>
              </div>
              {board.attention.length === 0 && <p className="ct-empty-note">Nothing needs you right now.</p>}
              <ul className="ct-alert-list">
                {board.attention.map((item) => (
                  <li key={item.key}>
                    <button type="button" className="ct-alert-btn" onClick={() => onOpenTask(item.key)}>
                      <span className={`ct-alert-icon sev-${item.severity}`} aria-hidden="true">
                        {item.severity === 'error' ? '✕' : '!'}
                      </span>
                      <span>
                        <span className="ct-alert-title">{item.title}</span>
                        <span className="ct-alert-detail">{item.detail}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
