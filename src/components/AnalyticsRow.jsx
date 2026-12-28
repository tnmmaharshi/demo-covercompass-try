export function AnalyticsRow({
  weekly,
  gateRates,
  timeRange,
  ciLoops,
  loopsMeta,
  alerts,
  onOpenTicket,
}) {
  const latest = weekly[weekly.length - 1]
  const maxWeekly = Math.max(1, ...weekly.map((w) => w.autonomous + w.assisted))
  const maxLoop = Math.max(1, ...ciLoops.map((b) => b.count))

  return (
    <section className="ct-analytics-grid" aria-label="Gate and agent analytics">
      <article className="ct-panel">
        <div className="ct-panel-head">
          <h2>Done tickets per week</h2>
          <span className="ct-panel-meta">last 12 weeks</span>
        </div>
        <div className="ct-legend">
          <span>
            <i className="swatch is-auto" aria-hidden="true" /> Autonomous
          </span>
          <span>
            <i className="swatch is-human" aria-hidden="true" /> Human-assisted
          </span>
          <strong className="ct-legend-summary">
            {latest.autonomous + latest.assisted} done, {latest.autonomous} autonomous
          </strong>
        </div>
        <div className="ct-bar-chart" role="img" aria-label={`Stacked weekly throughput from ${weekly[0].autonomous + weekly[0].assisted} to ${latest.autonomous + latest.assisted} done tickets`}>
          {weekly.map((item) => {
            const autoPct = (item.autonomous / maxWeekly) * 100
            const humanPct = (item.assisted / maxWeekly) * 100
            return (
              <div
                key={item.week}
                className="ct-bar-col"
                title={`${item.week}: ${item.autonomous} autonomous, ${item.assisted} human-assisted`}
              >
                <div className="ct-bar-stack">
                  <span className="ct-bar-seg is-human" style={{ height: `${humanPct}%` }} />
                  <span className="ct-bar-seg is-auto" style={{ height: `${autoPct}%` }} />
                </div>
                <span className="ct-bar-label">{item.week}</span>
              </div>
            )
          })}
        </div>
      </article>

      <article className="ct-panel">
        <div className="ct-panel-head">
          <h2>First-pass rate by gate</h2>
          <span className="ct-panel-meta">{timeRange.replace('Last ', '')}</span>
        </div>
        <ul className="ct-rate-list">
          {gateRates.map((item) => (
            <li key={item.gate} className="ct-rate-row">
              <span className="ct-rate-name">{item.gate}</span>
              <span className="ct-rate-track" aria-hidden="true">
                <span className="ct-rate-fill" style={{ width: `${item.rate ?? 0}%` }} />
              </span>
              <span className="ct-rate-val">{item.rate === null ? '–' : `${item.rate}%`}</span>
            </li>
          ))}
        </ul>
      </article>

      <article className="ct-panel">
        <div className="ct-panel-head">
          <h2>CI loops per merged PR</h2>
          <span className="ct-panel-meta">{loopsMeta}</span>
        </div>
        <div className="ct-bar-chart" role="img" aria-label={`Histogram of CI iterations before green, ${loopsMeta}`}>
          {ciLoops.map((item) => (
            <div
              key={item.bucket}
              className="ct-bar-col"
              title={`${item.bucket} iteration(s): ${item.count} PRs`}
            >
              <div className="ct-bar-stack">
                <span
                  className="ct-bar-seg is-auto"
                  style={{ height: `${(item.count / maxLoop) * 100}%` }}
                />
              </div>
              <span className="ct-bar-label">{item.bucket}</span>
            </div>
          ))}
        </div>
      </article>

      <article className="ct-panel">
        <div className="ct-panel-head">
          <h2>Needs attention</h2>
          <span className="ct-panel-meta">{alerts.length} open</span>
        </div>
        {alerts.length === 0 && <p className="ct-empty-note">Nothing needs you right now.</p>}
        <ul className="ct-alert-list">
          {alerts.map((alert) => {
            const inner = (
              <>
                <span className={`ct-alert-icon sev-${alert.severity}`} aria-hidden="true">
                  {alert.severity === 'error' ? '✕' : '!'}
                </span>
                <span>
                  <span className="ct-alert-title">{alert.title}</span>
                  <span className="ct-alert-detail">{alert.detail}</span>
                </span>
              </>
            )
            return (
              <li key={alert.id}>
                {alert.ticketId ? (
                  <button
                    type="button"
                    className="ct-alert-btn"
                    onClick={() => onOpenTicket(alert.ticketId)}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className="ct-alert-static">{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      </article>
    </section>
  )
}
