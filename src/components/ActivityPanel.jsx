import { useState } from 'react'
import { handleTabListKeys } from '../lib/tabKeys.js'

export function ActivityPanel({ events, onOpenTicket }) {
  const [tab, setTab] = useState('activity')

  const displayed =
    tab === 'audit' ? events.filter((evt) => evt.kind === 'control') : events

  return (
    <section className="ct-panel ct-activity-panel" aria-labelledby="activity-heading">
      <div className="ct-panel-head">
        <h2 id="activity-heading">Agent activity</h2>
        <div
          className="ct-mini-tabs"
          role="tablist"
          aria-label="Activity view"
          onKeyDown={handleTabListKeys}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activity'}
            tabIndex={tab === 'activity' ? 0 : -1}
            className={`ct-mini-tab ${tab === 'activity' ? 'is-active' : ''}`}
            onClick={() => setTab('activity')}
          >
            Live ({events.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'audit'}
            tabIndex={tab === 'audit' ? 0 : -1}
            className={`ct-mini-tab ${tab === 'audit' ? 'is-active' : ''}`}
            onClick={() => setTab('audit')}
          >
            Audit log ({events.filter((e) => e.kind === 'control').length})
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <p className="ct-empty-note">
          {tab === 'audit'
            ? 'No control actions recorded yet.'
            : 'Nothing has happened yet. Create an issue to start the agents.'}
        </p>
      ) : (
        <ul className="ct-activity-list" tabIndex={0} aria-label="Activity entries">
          {displayed.map((evt) => (
            <li key={evt.id} className={`ct-activity-item kind-${evt.kind}`}>
              <time className="ct-activity-time" dateTime={evt.at} title={evt.at}>
                {evt.time}
              </time>
              <span className="ct-activity-text">
                <strong>{evt.actor}</strong>
                {evt.ticketId ? (
                  <>
                    {' · '}
                    <button
                      type="button"
                      className="ct-link-btn"
                      onClick={() => onOpenTicket(evt.ticketId)}
                    >
                      {evt.ticketId}
                    </button>{' '}
                  </>
                ) : (
                  ' · '
                )}
                {evt.detail}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
