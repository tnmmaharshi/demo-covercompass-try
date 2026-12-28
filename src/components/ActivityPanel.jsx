import { useState } from 'react'

export function ActivityPanel({ events, onOpenTicket }) {
  const [tab, setTab] = useState('activity')

  
  const displayed =
    tab === 'audit' ? events.filter((evt) => evt.kind === 'control') : events

  return (
    <section className="ct-panel ct-activity-panel" aria-labelledby="activity-heading">
      <div className="ct-panel-head">
        <h2 id="activity-heading">Agent activity</h2>
        <div className="ct-mini-tabs" role="tablist" aria-label="Activity view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activity'}
            className={`ct-mini-tab ${tab === 'activity' ? 'is-active' : ''}`}
            onClick={() => setTab('activity')}
          >
            Live ({events.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'audit'}
            className={`ct-mini-tab ${tab === 'audit' ? 'is-active' : ''}`}
            onClick={() => setTab('audit')}
          >
            Audit log ({events.filter((e) => e.kind === 'control').length})
          </button>
        </div>
      </div>

      {displayed.length === 0 ? (
        <p className="ct-empty-note">
          No control actions recorded yet. Pause autonomy or click a ticket to approve, retry, or stop.
        </p>
      ) : (
        <ul className="ct-activity-list">
          {displayed.slice(0, 10).map((evt) => (
            <li key={evt.id} className={`ct-activity-item kind-${evt.kind}`}>
              <span className="ct-activity-time">{evt.time}</span>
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
