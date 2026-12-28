import { formatTokens } from '../lib/controlTower.js'
import { evaluateAgentRun } from '../lib/policyEvaluator.js'

export function TicketDrawer({ ticket, autonomyEnabled, onClose, onControlAction }) {
  if (!ticket) return null

  const policyDecision = evaluateAgentRun({
    globalAutonomyEnabled: autonomyEnabled && !ticket.paused,
    trustedInitiatorRole: true,
    loopsUsed: ticket.loopsUsed,
    loopBudget: ticket.loopBudget,
    tokensUsed: ticket.tokensUsed,
    tokenBudget: ticket.tokenBudget,
    riskTier: ticket.tier,
    humanApproved: ticket.humanApproved,
  })

  return (
    <div className="ct-drawer-backdrop" onClick={onClose}>
      <aside
        className="ct-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ct-drawer-head">
          <div>
            <div className="ct-drawer-kicker">
              <span>{ticket.id}</span>
              <span className={`ct-tier-badge tier-${ticket.tier.toLowerCase()}`}>
                {ticket.tier}
              </span>
              <span className="ct-stage-pill">{ticket.stage}</span>
            </div>
            <h2 id="drawer-title">{ticket.title}</h2>
          </div>
          <button
            type="button"
            className="ct-icon-close"
            onClick={onClose}
            aria-label="Close ticket details"
          >
            ✕
          </button>
        </div>

        <div className="ct-drawer-body">
          <div className="ct-kv-grid">
            <div>
              <span className="ct-kv-label">Assigned agent</span>
              <strong>{ticket.agent}</strong>
            </div>
            <div>
              <span className="ct-kv-label">Project / Team</span>
              <strong>
                {ticket.project} / {ticket.team}
              </strong>
            </div>
            <div>
              <span className="ct-kv-label">Loop budget</span>
              <strong>
                {ticket.loopsUsed} / {ticket.loopBudget}
              </strong>
            </div>
            <div>
              <span className="ct-kv-label">Token budget</span>
              <strong>
                {formatTokens(ticket.tokensUsed)} / {formatTokens(ticket.tokenBudget)}
              </strong>
            </div>
          </div>

          <section className="ct-drawer-section">
            <h3>OPA Policy Check</h3>
            <p className={`ct-policy-banner ${policyDecision.allowed ? 'is-allow' : 'is-deny'}`}>
              {policyDecision.allowed
                ? 'Autonomous execution ALLOWED under current policy.'
                : `Autonomous execution HELD: ${policyDecision.reasons.join(', ')}.`}
            </p>
          </section>

          <section className="ct-drawer-section">
            <h3>Acceptance Criteria</h3>
            <ul className="ct-check-list">
              {ticket.acceptanceCriteria.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="ct-drawer-section">
            <h3>Active Gates</h3>
            <ul className="ct-gate-pills">
              {ticket.gates.map((gate) => (
                <li key={gate.name} className={`gate-pill status-${gate.status}`}>
                  <span>{gate.name}</span>
                  <strong>{gate.status}</strong>
                </li>
              ))}
            </ul>
          </section>

          <section className="ct-drawer-section">
            <h3>Audited Control Actions</h3>
            <div className="ct-action-row">
              {ticket.stage === 'approval' && (
                <button
                  type="button"
                  className="ct-btn is-primary"
                  onClick={() => onControlAction(ticket.id, 'approve')}
                >
                  Approve ({ticket.tier})
                </button>
              )}
              <button
                type="button"
                className="ct-btn"
                onClick={() => onControlAction(ticket.id, 'retry')}
              >
                Retry
              </button>
              <button
                type="button"
                className="ct-btn"
                onClick={() => onControlAction(ticket.id, ticket.paused ? 'resume' : 'pause')}
              >
                {ticket.paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                className="ct-btn"
                onClick={() => onControlAction(ticket.id, 'advance')}
              >
                Advance stage
              </button>
              <button
                type="button"
                className="ct-btn is-danger"
                onClick={() => onControlAction(ticket.id, 'stop')}
              >
                Stop
              </button>
            </div>
            <p className="ct-drawer-hint">
              Every action is recorded in the Audit log tab with actor, ticket ID, and timestamp.
            </p>
          </section>
        </div>
      </aside>
    </div>
  )
}
