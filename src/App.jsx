import { useEffect, useMemo, useState } from 'react'
import { ActivityPanel } from './components/ActivityPanel.jsx'
import { AnalyticsRow } from './components/AnalyticsRow.jsx'
import { ArchitectureAgentsView } from './components/ArchitectureAgentsView.jsx'
import { FlowBoard } from './components/FlowBoard.jsx'
import { Header } from './components/Header.jsx'
import { KpiStrip } from './components/KpiStrip.jsx'
import { PipelineView } from './components/PipelineView.jsx'
import { SpendTable } from './components/SpendTable.jsx'
import { TicketDrawer } from './components/TicketDrawer.jsx'
import {
  CI_LOOPS_HISTOGRAM,
  DONE_PER_WEEK,
  FIRST_PASS_BY_GATE,
  INITIAL_ACTIVITY,
  INITIAL_ALERTS,
  INITIAL_TICKETS,
  KPI_PRESETS,
  SPEND_BY_AGENT,
} from './data/mockData.js'
import {
  applyTicketControlAction,
  computeInFlightSummary,
  createAuditEntry,
  filterTickets,
} from './lib/controlTower.js'
import './App.css'

const TABS = [
  { id: 'control-tower', label: 'Control Tower' },
  { id: 'pipeline-gates', label: 'Pipeline & Gates' },
  { id: 'agents-security', label: 'Agents & Security' },
]

function App() {
  const [activeTab, setActiveTab] = useState('control-tower')
  const [project, setProject] = useState('All')
  const [team, setTeam] = useState('All')
  const [timeRange, setTimeRange] = useState('Last 30 days')
  const [autonomyEnabled, setAutonomyEnabled] = useState(true)
  const [tickets, setTickets] = useState(INITIAL_TICKETS)
  const [events, setEvents] = useState(INITIAL_ACTIVITY)
  const [selectedTicketId, setSelectedTicketId] = useState(null)

  const filteredTickets = useMemo(
    () => filterTickets(tickets, { project, team }),
    [tickets, project, team],
  )
  const summary = useMemo(() => computeInFlightSummary(filteredTickets), [filteredTickets])
  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId],
  )
  const preset = KPI_PRESETS[timeRange] || KPI_PRESETS['Last 30 days']

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedTicketId(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleToggleAutonomy = () => {
    const next = !autonomyEnabled
    setAutonomyEnabled(next)
    setEvents((prev) => [
      createAuditEntry({
        actor: 'Operator',
        ticketId: null,
        action: next ? 'resume_all' : 'pause_all',
        detail: next
          ? 'Global kill switch released; autonomous runs resumed'
          : 'Global kill switch engaged; all autonomous runs paused',
        kind: 'control',
      }),
      ...prev,
    ])
  }

  const handleTicketControlAction = (ticketId, action) => {
    const target = tickets.find((t) => t.id === ticketId)
    if (!target) return

    const result = applyTicketControlAction(target, action)
    if (result.changed) {
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? result.ticket : t)))
    }
    setEvents((prev) => [
      createAuditEntry({
        actor: 'Operator',
        ticketId,
        action,
        detail: result.summary,
        kind: 'control',
      }),
      ...prev,
    ])
  }

  const alerts = useMemo(() => {
    return INITIAL_ALERTS.filter((al) => {
      if (!al.ticketId) return true
      const t = tickets.find((item) => item.id === al.ticketId)
      if (!t) return false
      if (al.id === 'al-1') return t.stage === 'blocked'
      if (al.id === 'al-2') return t.stage === 'approval'
      return true
    })
  }, [tickets])

  return (
    <div className="ct-shell">
      <Header
        project={project}
        team={team}
        timeRange={timeRange}
        autonomyEnabled={autonomyEnabled}
        onProjectChange={setProject}
        onTeamChange={setTeam}
        onTimeRangeChange={setTimeRange}
        onToggleAutonomy={handleToggleAutonomy}
      />

      <nav className="ct-tab-bar" aria-label="Control tower views">
        <div className="ct-tab-list" role="tablist" aria-label="Control tower views">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              className={`ct-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="ct-main">
        {activeTab === 'control-tower' && (
          <>
            <KpiStrip summary={summary} preset={preset} />

            <div className="ct-middle-grid">
              <FlowBoard
                tickets={filteredTickets}
                selectedTicketId={selectedTicketId}
                onSelectTicket={(ticket) => setSelectedTicketId(ticket.id)}
              />
              <ActivityPanel
                events={events}
                onOpenTicket={(id) => setSelectedTicketId(id)}
              />
              <SpendTable rows={SPEND_BY_AGENT} timeRange={timeRange} />
            </div>

            <AnalyticsRow
              weekly={DONE_PER_WEEK}
              gateRates={FIRST_PASS_BY_GATE}
              ciLoops={CI_LOOPS_HISTOGRAM}
              alerts={alerts}
              onOpenTicket={(id) => setSelectedTicketId(id)}
            />
          </>
        )}

        {activeTab === 'pipeline-gates' && <PipelineView />}
        {activeTab === 'agents-security' && <ArchitectureAgentsView />}
      </main>

      <TicketDrawer
        ticket={selectedTicket}
        autonomyEnabled={autonomyEnabled}
        onClose={() => setSelectedTicketId(null)}
        onControlAction={handleTicketControlAction}
      />
    </div>
  )
}

export default App
