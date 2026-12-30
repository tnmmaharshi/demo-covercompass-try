import { PROJECTS, TEAMS, TIME_RANGES } from '../data/mockData.js'

export function Header({
  showControls,
  project,
  team,
  timeRange,
  autonomyEnabled,
  onProjectChange,
  onTeamChange,
  onTimeRangeChange,
  onToggleAutonomy,
  onNewIssue,
  onClear,
}) {
  return (
    <header className="ct-header">
      <div className="ct-brand">
        <span className="ct-brand-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="3" y="4" width="7" height="16" rx="1.5" />
            <rect x="14" y="4" width="7" height="9" rx="1.5" />
            <rect x="14" y="16" width="7" height="4" rx="1" />
          </svg>
        </span>
        <h1>Agentic SDLC Control Tower</h1>
      </div>

      {showControls && (
        <>
          <div className="ct-filters" role="group" aria-label="Dashboard filters">
            <label className="ct-select-wrap">
              <span className="sr-only">Project filter</span>
              <select value={project} onChange={(e) => onProjectChange(e.target.value)}>
                {PROJECTS.map((item) => (
                  <option key={item} value={item}>
                    Project: {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="ct-select-wrap">
              <span className="sr-only">Team filter</span>
              <select value={team} onChange={(e) => onTeamChange(e.target.value)}>
                {TEAMS.map((item) => (
                  <option key={item} value={item}>
                    Team: {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="ct-select-wrap">
              <span className="sr-only">Time range filter</span>
              <select value={timeRange} onChange={(e) => onTimeRangeChange(e.target.value)}>
                {TIME_RANGES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ct-header-actions">
            <span className="ct-sample-tag">Simulated agents</span>
            <span
              className={`ct-status-pill ${autonomyEnabled ? 'is-on' : 'is-paused'}`}
              role="status"
              aria-live="polite"
            >
              <span className="ct-dot" aria-hidden="true" />
              {autonomyEnabled ? 'Autonomy ON' : 'Autonomy PAUSED'}
            </span>
            <button
              type="button"
              className={`ct-kill-btn ${autonomyEnabled ? 'is-pause' : 'is-resume'}`}
              onClick={onToggleAutonomy}
            >
              {autonomyEnabled ? '■ Pause all' : '▶ Resume all'}
            </button>
            <button type="button" className="ct-reset-btn" onClick={onClear}>
              Clear board
            </button>
            <button type="button" className="ct-new-btn" onClick={onNewIssue}>
              + New issue
            </button>
          </div>
        </>
      )}
    </header>
  )
}
