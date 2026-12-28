import {
  AUTO_DEPLOY_PIPELINE,
  CANARY_STEPS,
  FIVE_GATE_STAGES,
} from '../data/architectureData.js'

export function PipelineView() {
  return (
    <div className="ct-subview">
      <section className="ct-dark-card">
        <div className="ct-eyebrow">QUALITY AND SECURITY GATES</div>
        <h2>Five stages of checks on every change</h2>
        <div className="ct-five-grid">
          {FIVE_GATE_STAGES.map((stage) => (
            <article key={stage.stage} className="ct-stage-card">
              <div className="ct-stage-num">{stage.stage}</div>
              <h3>{stage.title}</h3>
              <div className="ct-stage-sub">{stage.subtitle}</div>
              <ul>
                {stage.checks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <span className="ct-stage-status">{stage.status}</span>
            </article>
          ))}
        </div>
        <p className="ct-dark-foot">
          Failed gates loop findings back to the agent automatically. Agents may{' '}
          <strong>propose</strong> a false positive, but only your human security owner can accept it.
        </p>
      </section>

      <section className="ct-dark-card">
        <div className="ct-eyebrow">AUTO-DEPLOYMENT</div>
        <h2>Build once, release safely, roll back on its own</h2>

        <div className="ct-flow-strip">
          {AUTO_DEPLOY_PIPELINE.map((step, idx) => (
            <div key={step.title} className="ct-flow-step-wrap">
              <article className="ct-flow-step">
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </article>
              {idx < AUTO_DEPLOY_PIPELINE.length - 1 && (
                <span className="ct-arrow" aria-hidden="true">→</span>
              )}
            </div>
          ))}
        </div>

        <div className="ct-canary-box">
          <div className="ct-eyebrow">PRODUCTION CANARY · ARGO ROLLOUTS</div>
          <div className="ct-canary-row">
            {CANARY_STEPS.map((step, idx) => (
              <div key={step.pct} className="ct-flow-step-wrap">
                <article className={`ct-canary-step ${step.highlight ? 'is-final' : ''}`}>
                  <strong>{step.pct}</strong>
                  <span>{step.label}</span>
                </article>
                {idx < CANARY_STEPS.length - 1 && (
                  <span className="ct-arrow" aria-hidden="true">→</span>
                )}
              </div>
            ))}
            <article className="ct-rollback-box">
              <strong>Any failed analysis</strong>
              <span>Automatic rollback to stable, bug ticket opened, Slack alert sent.</span>
            </article>
          </div>
          <p className="ct-canary-caption">
            Each step checks Prometheus SLOs: error rate &lt; 1%, p95 latency within SLO, saturation &lt; 80%, and key business metric in band.
          </p>
        </div>
      </section>
    </div>
  )
}
