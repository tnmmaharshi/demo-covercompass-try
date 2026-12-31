import { useMemo } from 'react'
import { REPO } from '../lib/github.js'
import { workKey } from '../lib/history.js'
import { buildLiveBoard } from '../lib/liveBoard.js'
import { ActivityPanel } from './ActivityPanel.jsx'
import { GitHubBar } from './GitHubBar.jsx'
import { TaskStrip } from './TaskStrip.jsx'

export function LiveBoardView({ site, onOpenTask, onOpenHistory }) {
  const { token, data, loadError } = site
  const board = useMemo(() => data && buildLiveBoard(data), [data])

  const openNumber = (id) => {
    const task = data.active.find((item) => `#${item.number}` === id)
    if (task) onOpenTask(task.key)
    // GitHub forwards this address when the number is a pull request.
    else window.open(`https://github.com/${REPO}/issues/${id.slice(1)}`, '_blank', 'noopener')
  }
  const open = ({ task }) => (task.pull && !task.status ? onOpenHistory(workKey(task.pull)) : onOpenTask(task.key))

  return (
    <div className="ct-view">
      <GitHubBar site={site} title="Live board">
        Your real tasks and the agents working on them. It refreshes every 20 seconds.
      </GitHubBar>

      {token && !data && !loadError && <p className="ct-empty">Loading from GitHub…</p>}
      {board && (
        <>
          <div className="ct-bays">
            {board.bays.map((bay) => (
              <section key={bay.id} aria-labelledby={`bay-${bay.id}`}>
                <h2 id={`bay-${bay.id}`}>
                  {bay.label} <span className="ct-count">{bay.strips.length}</span>
                </h2>
                {bay.strips.length === 0 ? (
                  <p className="ct-empty">{bay.empty}</p>
                ) : (
                  <ul className="ct-strips">
                    {bay.strips.map((strip) => (
                      <TaskStrip key={strip.task.key} strip={strip} onOpen={() => open(strip)} />
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <section aria-labelledby="figures-heading">
            <h2 id="figures-heading">How it is going</h2>
            <dl className="ct-figures">
              {board.kpis.map((card) => (
                <div key={card.label}>
                  <dt>{card.label}</dt>
                  <dd>
                    <strong>{card.value}</strong>
                    <small>{card.sub}</small>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="ct-hint">Counted from the latest 100 runs and 50 pull requests on GitHub.</p>
          </section>

          <div className="ct-two">
            <section className="ct-panel" aria-labelledby="workers-heading">
              <h2 id="workers-heading">Agents and checks</h2>
              <ul className="ct-rows">
                {board.workers.map((worker) => (
                  <li key={worker.file}>
                    <div>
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
                    </div>
                    <span className={`ct-badge is-${worker.tone}`}>{worker.label}</span>
                  </li>
                ))}
              </ul>
            </section>
            <ActivityPanel events={board.events} onOpenTicket={openNumber} />
          </div>
        </>
      )}
    </div>
  )
}
