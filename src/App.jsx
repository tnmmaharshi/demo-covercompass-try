import { useEffect, useMemo, useReducer, useState } from 'react'
import { ActivityPanel } from './components/ActivityPanel.jsx'
import { AnalyticsRow } from './components/AnalyticsRow.jsx'
import { ArchitectureAgentsView } from './components/ArchitectureAgentsView.jsx'
import { FlowBoard } from './components/FlowBoard.jsx'
import { Header } from './components/Header.jsx'
import { HistoryView } from './components/HistoryView.jsx'
import { KpiStrip } from './components/KpiStrip.jsx'
import { LiveBoardView } from './components/LiveBoardView.jsx'
import { NewIssueDialog } from './components/NewIssueDialog.jsx'
import { PipelineView } from './components/PipelineView.jsx'
import { SpendTable } from './components/SpendTable.jsx'
import { TicketDrawer } from './components/TicketDrawer.jsx'
import { WebsiteView } from './components/WebsiteView.jsx'
import {
  CI_LOOPS_HISTOGRAM,
  DONE_PER_WEEK,
  FIRST_PASS_BY_RANGE,
  GATE_ALERTS,
  INITIAL_ACTIVITY,
  INITIAL_TICKETS,
  KPI_PRESETS,
  SPEND_BY_RANGE,
} from './data/mockData.js'
import { computeAlerts, computeInFlightSummary, filterTickets } from './lib/controlTower.js'
import { computeLiveMetrics } from './lib/liveMetrics.js'
import { handleTabListKeys } from './lib/tabKeys.js'
import {
  createInitialState,
  loadState,
  nextIssueId,
  saveState,
  towerReducer,
} from './lib/towerState.js'
import { useWebsiteTasks } from './lib/useWebsiteTasks.js'
import './App.css'

const TABS = [
  { id: 'website', label: 'Website' },
  { id: 'live-board', label: 'Live board' },
  { id: 'history', label: 'History' },
  { id: 'pipeline-gates', label: 'Pipeline & Gates' },
  { id: 'agents-security', label: 'Agents & Security' },
  { id: 'simulation', label: 'Demo' },
]

const EMPTY_STATE = createInitialState()
const SAMPLE_STATE = createInitialState({
  tickets: INITIAL_TICKETS,
  events: INITIAL_ACTIVITY,
  sample: true,
})

// Reading window.localStorage itself throws when the browser blocks site data.
function getStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function App() {
  const [activeTab, setActiveTab] = useState(
    () => TABS.find((tab) => `#${tab.id}` === window.location.hash)?.id ?? TABS[0].id,
  )
  const [project, setProject] = useState('All')
  const [team, setTeam] = useState('All')
  const [timeRange, setTimeRange] = useState('Last 30 days')
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [isCreating, setIsCreating] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [state, dispatch] = useReducer(towerReducer, EMPTY_STATE, (initial) =>
    loadState(getStorage(), initial),
  )
  const { tickets, events, autonomyEnabled, sample } = state
  const site = useWebsiteTasks()
  const [historyKey, setHistoryKey] = useState(null)

  const openTask = (key) => {
    site.setSelectedKey(key)
    setActiveTab('website')
  }
  const openHistory = (key) => {
    setHistoryKey(key)
    setActiveTab('history')
  }

  // The address keeps the tab, so a refresh stays where you were.
  useEffect(() => window.history.replaceState(null, '', `#${activeTab}`), [activeTab])

  useEffect(() => saveState(getStorage(), state), [state])

  useEffect(() => {
    if (!autonomyEnabled) return undefined
    const tick = () => {
      const at = Date.now()
      setNow(at)
      dispatch({ type: 'tick', at })
    }
    // The sample board is busy, so it moves more slowly than your own issues.
    const timer = setInterval(tick, sample ? 4000 : 2000)
    return () => clearInterval(timer)
  }, [autonomyEnabled, sample])

  const filteredTickets = useMemo(
    () => filterTickets(tickets, { project, team }),
    [tickets, project, team],
  )
  const boardTickets = filteredTickets.filter((t) => t.stage !== 'done')
  const doneTickets = filteredTickets.filter((t) => t.stage === 'done')
  const isFiltered = project !== 'All' || team !== 'All'
  const visibleIds = new Set(filteredTickets.map((t) => t.id))
  const visibleEvents = events.filter((evt) => !evt.ticketId || visibleIds.has(evt.ticketId))
  const alerts = [...computeAlerts(filteredTickets), ...(sample ? GATE_ALERTS : [])]

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) || null
  const ticketEvents = events.filter((evt) => evt.ticketId === selectedTicketId)

  const metrics = useMemo(() => {
    if (!sample) return computeLiveMetrics(filteredTickets, timeRange, now)
    // Sample figures, plus whatever has been finished on the board this week.
    const done = tickets.filter((t) => t.stage === 'done')
    const assisted = done.filter((t) => t.assisted).length
    const current = DONE_PER_WEEK.at(-1)
    return {
      preset: KPI_PRESETS[timeRange],
      spend: SPEND_BY_RANGE[timeRange],
      gateRates: FIRST_PASS_BY_RANGE[timeRange],
      ciLoops: CI_LOOPS_HISTOGRAM,
      loopsMeta: 'n = 120 · median 2 · p90 5',
      weekly: [
        ...DONE_PER_WEEK.slice(0, -1),
        {
          ...current,
          autonomous: current.autonomous + done.length - assisted,
          assisted: current.assisted + assisted,
        },
      ],
    }
  }, [sample, tickets, filteredTickets, timeRange, now])

  const replaceBoard = (initial) => {
    setSelectedTicketId(null)
    dispatch({ type: 'reset', initial })
  }

  const handleClear = () => {
    const message = 'Clear the board? This removes every ticket and the audit log.'
    if (tickets.length === 0 || window.confirm(message)) replaceBoard(EMPTY_STATE)
  }

  const handleCreate = (issue) => {
    const at = Date.now()
    setNow(at)
    setIsCreating(false)
    setProject('All')
    setTeam('All')
    setActiveTab('simulation')
    setSelectedTicketId(nextIssueId(state))
    dispatch({ type: 'create', ...issue, at })
  }

  return (
    <div className="ct-shell">
      <Header
        showControls={activeTab === 'simulation'}
        project={project}
        team={team}
        timeRange={timeRange}
        autonomyEnabled={autonomyEnabled}
        onProjectChange={setProject}
        onTeamChange={setTeam}
        onTimeRangeChange={setTimeRange}
        onToggleAutonomy={() => dispatch({ type: 'toggle-autonomy', at: Date.now() })}
        onNewIssue={() => setIsCreating(true)}
        onClear={handleClear}
      />

      <nav className="ct-tab-bar" aria-label="Control tower views">
        <div
          className="ct-tab-list"
          role="tablist"
          aria-label="Control tower views"
          onKeyDown={handleTabListKeys}
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls="view-panel"
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`ct-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="ct-main">
        <div
          id="view-panel"
          className="ct-view"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
        >
        {activeTab === 'website' && <WebsiteView site={site} onOpenHistory={openHistory} />}
        {activeTab === 'live-board' && <LiveBoardView site={site} onOpenTask={openTask} onOpenHistory={openHistory} />}
        {activeTab === 'history' && (
          <HistoryView site={site} selectedKey={historyKey} onSelect={setHistoryKey} />
        )}
        {activeTab === 'simulation' && (
          <>
            <KpiStrip
              summary={computeInFlightSummary(filteredTickets)}
              preset={metrics.preset}
            />
            {sample && isFiltered && (
              <p className="ct-scope-note">
                Filters apply to tickets, activity and alerts. Delivery metrics, spend and charts
                cover all projects.
              </p>
            )}

            <div className="ct-middle-grid">
              <FlowBoard
                tickets={boardTickets}
                doneTickets={doneTickets}
                isEmpty={tickets.length === 0}
                onNewIssue={() => setIsCreating(true)}
                onLoadSample={() => replaceBoard(SAMPLE_STATE)}
                selectedTicketId={selectedTicketId}
                onSelectTicket={(ticket) => setSelectedTicketId(ticket.id)}
              />
              <ActivityPanel
                events={visibleEvents}
                onOpenTicket={(id) => setSelectedTicketId(id)}
              />
              <SpendTable rows={metrics.spend} timeRange={timeRange} />
            </div>

            <AnalyticsRow
              weekly={metrics.weekly}
              gateRates={metrics.gateRates}
              timeRange={timeRange}
              ciLoops={metrics.ciLoops}
              loopsMeta={metrics.loopsMeta}
              alerts={alerts}
              onOpenTicket={(id) => setSelectedTicketId(id)}
            />
          </>
        )}

        {activeTab === 'pipeline-gates' && <PipelineView />}
        {activeTab === 'agents-security' && <ArchitectureAgentsView />}
        </div>
      </main>

      {isCreating && (
        <NewIssueDialog onCreate={handleCreate} onClose={() => setIsCreating(false)} />
      )}

      <TicketDrawer
        key={selectedTicketId}
        ticket={selectedTicket}
        events={ticketEvents}
        autonomyEnabled={autonomyEnabled}
        onClose={() => setSelectedTicketId(null)}
        onControlAction={(ticketId, action) =>
          dispatch({ type: 'control', ticketId, action, at: Date.now() })
        }
      />
    </div>
  )
}

export default App
