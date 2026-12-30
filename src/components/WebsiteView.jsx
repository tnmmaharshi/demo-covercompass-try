import { LIVE_URL, REPO } from '../lib/github.js'
import { workKey } from '../lib/history.js'
import { GitHubBar } from './GitHubBar.jsx'
import { SitePreview } from './SitePreview.jsx'
import { StatusBadge } from './StatusBadge.jsx'
import { WebsiteTask } from './WebsiteTask.jsx'

export function WebsiteView({ site, onOpenHistory }) {
  const { token, github, data, loadError, selectedKey, setSelectedKey, busy, run } = site
  const active = data?.active ?? []
  const selected = active.find((task) => task.key === selectedKey) ?? null

  return (
    <div className="ct-web">
      <GitHubBar site={site} title="Your website">
        <a href={LIVE_URL} target="_blank" rel="noopener noreferrer">
          {new URL(LIVE_URL).host}
        </a>{' '}
        is controlled by{' '}
        <a href={`https://github.com/${REPO}`} target="_blank" rel="noopener noreferrer">
          {REPO}
        </a>
        . Everything on this tab is real.
      </GitHubBar>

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
                    <button type="button" className="ct-link-btn" onClick={() => onOpenHistory(workKey(item.pull))}>
                      {item.title}
                    </button>{' '}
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
    </div>
  )
}
