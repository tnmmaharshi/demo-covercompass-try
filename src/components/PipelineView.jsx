import {
  AUTO_DEPLOY_PIPELINE,
  CANARY_STEPS,
  FIVE_GATE_STAGES,
} from '../data/architectureData.js'
import { PageHead } from './PageHead.jsx'

export function PipelineView() {
  return (
    <div className="ct-view">
      <PageHead title="Pipeline & Gates">
        How this project is meant to check and release code. This page explains the plan; the Live board shows real runs.
      </PageHead>
      <section className="ct-panel">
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
        <p className="ct-hint">
          Failed gates loop findings back to the agent automatically. Agents may{' '}
          <strong>propose</strong> a false positive, but only your human security owner can accept it.
        </p>
      </section>

      <section className="ct-panel">
        <h2>Build once, release safely, roll back on its own</h2>

        <div className="ct-flow-strip">
          {AUTO_DEPLOY_PIPELINE.map((step) => (
            <div key={step.title} className="ct-flow-step-wrap">
              <article className="ct-flow-step">
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </article>
            </div>
          ))}
        </div>

        <div className="ct-canary-box">
          <h3>Production canary with Argo Rollouts</h3>
          <div className="ct-canary-row">
            {CANARY_STEPS.map((step) => (
              <div key={step.pct} className="ct-flow-step-wrap">
                <article className={`ct-canary-step ${step.highlight ? 'is-final' : ''}`}>
                  <strong>{step.pct}</strong>
                  <span>{step.label}</span>
                </article>
              </div>
            ))}
            <article className="ct-rollback-box">
              <strong>Any failed analysis</strong>
              <span>Automatic rollback to stable, bug ticket opened, Slack alert sent.</span>
            </article>
          </div>
          <p className="ct-hint">
            Each step checks Prometheus SLOs: error rate &lt; 1%, p95 latency within SLO, saturation &lt; 80%, and key business metric in band.
          </p>
        </div>
      </section>
    </div>
  )
}
