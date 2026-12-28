export function KpiStrip({ summary, preset }) {
  const cards = [
    {
      label: 'Tickets in flight',
      value: `${summary.inFlight}`,
      sub: `${summary.building} building · ${summary.inGates} in gates`,
      tone: 'neutral',
    },
    {
      label: 'Autonomous completion',
      value: preset.autonomousCompletion.value,
      sub: preset.autonomousCompletion.delta,
      tone: 'positive',
    },
    {
      label: 'Lead time, ticket → prod',
      value: preset.leadTime.value,
      sub: preset.leadTime.delta,
      tone: 'positive',
    },
    {
      label: 'Deployment frequency',
      value: preset.deployFrequency.value,
      sub: preset.deployFrequency.delta,
      tone: 'neutral',
    },
    {
      label: 'Change failure rate',
      value: preset.changeFailureRate.value,
      sub: preset.changeFailureRate.delta,
      tone: 'positive',
    },
    {
      label: 'Failed deploy recovery',
      value: preset.recoveryTime.value,
      sub: preset.recoveryTime.delta,
      tone: 'neutral',
    },
    {
      label: 'Cost per done ticket',
      value: preset.costPerTicket.value,
      sub: preset.costPerTicket.delta,
      tone: 'neutral',
    },
  ]

  return (
    <section className="ct-kpi-strip" aria-label="Delivery and cost metrics">
      {cards.map((card) => (
        <article key={card.label} className="ct-kpi-card">
          <div className="ct-kpi-label">{card.label}</div>
          <div className="ct-kpi-value">{card.value}</div>
          <div className={`ct-kpi-sub ${card.tone === 'positive' && !preset.neutral ? 'is-positive' : ''}`}>
            {card.sub}
          </div>
        </article>
      ))}
    </section>
  )
}
