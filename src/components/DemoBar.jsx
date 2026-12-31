import { PROJECTS, TEAMS, TIME_RANGES } from '../data/mockData.js'
import { PageHead } from './PageHead.jsx'

function Filter({ label, prefix = '', value, options, onChange }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {prefix}
            {item}
          </option>
        ))}
      </select>
    </label>
  )
}

export function DemoBar({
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
    <>
      <PageHead
        title="Demo"
        actions={
          <>
            <button type="button" className="ct-btn" onClick={onClear}>
              Clear board
            </button>
            <button type="button" className="ct-btn is-primary" onClick={onNewIssue}>
              + New issue
            </button>
          </>
        }
      >
        A practice board. The agents and numbers here are made up, so nothing you do changes your website.
      </PageHead>
      <div className="ct-toolbar">
        <div className="ct-actions" role="group" aria-label="Dashboard filters">
          <Filter label="Project filter" prefix="Project: " value={project} options={PROJECTS} onChange={onProjectChange} />
          <Filter label="Team filter" prefix="Team: " value={team} options={TEAMS} onChange={onTeamChange} />
          <Filter label="Time range filter" value={timeRange} options={TIME_RANGES} onChange={onTimeRangeChange} />
        </div>
        <div className="ct-actions">
          <span className={`ct-badge is-${autonomyEnabled ? 'good' : 'bad'}`} role="status" aria-live="polite">
            {autonomyEnabled ? 'Autonomy ON' : 'Autonomy PAUSED'}
          </span>
          <button type="button" className={`ct-btn ${autonomyEnabled ? 'is-danger' : ''}`} onClick={onToggleAutonomy}>
            {autonomyEnabled ? 'Pause all' : 'Resume all'}
          </button>
        </div>
      </div>
    </>
  )
}
