import { Track } from './Track.jsx'

/** One task as a flight strip: number, title and next step, progress, and one action. */
export function TaskStrip({ strip, onOpen }) {
  const { task, tone, next, action } = strip
  return (
    <li className={`ct-strip is-${tone}`}>
      <span className="ct-strip-number">#{task.number}</span>
      <div className="ct-strip-title">
        <h3>{task.title}</h3>
        <p>{next}</p>
      </div>
      <Track task={task} />
      <div className="ct-strip-action">
        <button
          type="button"
          className={`ct-btn ${tone === 'attention' || tone === 'halted' ? 'is-primary' : ''}`}
          aria-label={`${action}: ${task.title}`}
          onClick={onOpen}
        >
          {action}
        </button>
      </div>
    </li>
  )
}
