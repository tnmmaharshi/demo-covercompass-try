import { useLayoutEffect, useRef } from 'react'
import { formatTokens, getAgentProgress, getAvailableActions } from '../lib/controlTower.js'
import { evaluateAgentRun } from '../lib/policyEvaluator.js'

export function TicketDrawer({ ticket, events, autonomyEnabled, onClose, onControlAction }) {
  const dialogRef = useRef(null)
  const isOpen = Boolean(ticket)

  // A native modal dialog traps focus, closes on Escape and restores focus on close.
  // Layout effect: close() must run while the dialog is still in the DOM to restore focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!isOpen || !dialog) return undefined
    dialog.showModal()
    return () => dialog.close()
  }, [isOpen])

  if (!ticket) return null

  const available = getAvailableActions(ticket)
  const lastAction = events.find((evt) => evt.kind === 'control')
  const act = (action) => onControlAction(ticket.id, action)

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
    <dialog
      ref={dialogRef}
      className="ct-drawer"
      aria-labelledby="drawer-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="ct-drawer-inner">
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
            <h3>Audited Control Actions</h3>
            <div className="ct-action-row">
              {available.approve && (
                <button type="button" className="ct-btn is-primary" onClick={() => act('approve')}>
                  Approve ({ticket.tier})
                </button>
              )}
              <button
                type="button"
                className="ct-btn"
                disabled={!available.retry}
                onClick={() => act('retry')}
              >
                Retry
              </button>
              <button
                type="button"
                className="ct-btn"
                disabled={!available.pause && !available.resume}
                onClick={() => act(available.resume ? 'resume' : 'pause')}
              >
                {available.resume ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                className="ct-btn"
                disabled={!available.advance}
                onClick={() => act('advance')}
              >
                Advance stage
              </button>
              {available.rollback && (
                <button type="button" className="ct-btn is-danger" onClick={() => act('rollback')}>
                  Fail canary analysis
                </button>
              )}
              <button
                type="button"
                className="ct-btn is-danger"
                disabled={!available.stop}
                onClick={() => act('stop')}
              >
                Stop
              </button>
            </div>
            <p className="ct-action-result" role="status">
              {lastAction ? `${lastAction.time} · ${lastAction.detail}` : ''}
            </p>
            <p className="ct-drawer-hint">
              Every action is recorded in the Audit log tab with actor, ticket ID, and timestamp.
            </p>
          </section>

          <section className="ct-drawer-section">
            <h3>Agents on this ticket</h3>
            <ol className="ct-journey">
              {getAgentProgress(ticket).map((row) => (
                <li key={row.agent} className={`is-${row.status}`}>
                  <span className="ct-journey-mark" aria-hidden="true" />
                  <span>
                    <strong>{row.agent}</strong>
                    <span className="ct-journey-job">{row.job}</span>
                  </span>
                  <span className="ct-journey-status">{row.status}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="ct-drawer-section">
            <h3>OPA Policy Check</h3>
            <p className={`ct-policy-banner ${policyDecision.allowed ? 'is-allow' : 'is-deny'}`}>
              {ticket.stage === 'done'
                ? 'Released to production; no further runs.'
                : policyDecision.allowed
                ? 'Autonomous execution ALLOWED under current policy.'
                : `Autonomous execution HELD: ${policyDecision.reasons.join(', ')}.`}
            </p>
          </section>

          <section className="ct-drawer-section">
            <h3>Acceptance Criteria</h3>
            {ticket.acceptanceCriteria.length === 0 && (
              <p className="ct-empty-note">The Refiner has not written them yet.</p>
            )}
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
            <h3>Work log</h3>
            <ul className="ct-work-log">
              {events.map((evt) => (
                <li key={evt.id}>
                  <strong>{evt.actor}</strong> {evt.detail}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </dialog>
  )
}
