import {
  STAGES,
  formatLoopLabel,
  getBudgetRatio,
  groupTicketsByStage,
} from '../lib/controlTower.js'

export function FlowBoard({
  tickets,
  doneTickets,
  isEmpty,
  onSelectTicket,
  onNewIssue,
  onLoadSample,
  selectedTicketId,
}) {
  const grouped = groupTicketsByStage(tickets)

  return (
    <section className="ct-panel ct-flow-panel" aria-labelledby="flow-board-heading">
      <div className="ct-panel-head">
        <h2 id="flow-board-heading">Live flow board</h2>
        <span className="ct-panel-meta">
          {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'} · loop counter shows used / budget
        </span>
      </div>

      {isEmpty && (
        <div className="ct-start">
          <h3>Create an issue and the agents do the rest</h3>
          <p>
            They refine it, plan it, build it, check it and release it. You are only asked to step
            in for risky work or when something is blocked.
          </p>
          <div className="ct-action-row">
            <button type="button" className="ct-btn is-primary" onClick={onNewIssue}>
              Create your first issue
            </button>
            <button type="button" className="ct-btn" onClick={onLoadSample}>
              Load sample data
            </button>
          </div>
        </div>
      )}

      <div className="ct-board-grid">
        {STAGES.map((stage) => {
          const stageTickets = grouped[stage.id] || []
          const isBlockedCol = stage.id === 'blocked'

          return (
            <div
              key={stage.id}
              className={`ct-column ${isBlockedCol ? 'is-blocked-col' : ''}`}
              aria-label={`${stage.label} (${stageTickets.length})`}
            >
              <div className="ct-col-head">
                <span className="ct-col-title">{stage.label}</span>
                <span className={`ct-col-count ${isBlockedCol ? 'is-danger' : ''}`}>
                  {stageTickets.length}
                </span>
              </div>

              <div className="ct-col-cards">
                {stageTickets.length === 0 ? (
                  <div className="ct-col-empty">No tickets</div>
                ) : (
                  stageTickets.map((ticket) => {
                    const ratio = getBudgetRatio(ticket)
                    const barTone =
                      ticket.stage === 'blocked' || ratio >= 1
                        ? 'is-danger'
                        : ratio >= 0.75
                          ? 'is-warn'
                          : 'is-normal'

                    return (
                      <button
                        key={ticket.id}
                        type="button"
                        className={`ct-ticket-card ${selectedTicketId === ticket.id ? 'is-selected' : ''} ${ticket.paused ? 'is-paused' : ''}`}
                        onClick={() => onSelectTicket(ticket)}
                      >
                        <div className="ct-ticket-top">
                          <span className="ct-ticket-id">{ticket.id}</span>
                          <span className={`ct-tier-badge tier-${ticket.tier.toLowerCase()}`}>
                            {ticket.tier}
                          </span>
                        </div>
                        <div className="ct-ticket-note">{formatLoopLabel(ticket)}</div>
                        <div className="ct-budget-track" aria-hidden="true">
                          <span
                            className={`ct-budget-fill ${barTone}`}
                            style={{ width: `${Math.max(10, Math.round(ratio * 100))}%` }}
                          />
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
      </div>

      {doneTickets.length > 0 && (
        <div className="ct-done">
          <h3>Done ({doneTickets.length})</h3>
          <ul>
            {doneTickets.map((ticket) => (
              <li key={ticket.id}>
                <button type="button" onClick={() => onSelectTicket(ticket)}>
                  <strong>✓ {ticket.id}</strong> {ticket.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
