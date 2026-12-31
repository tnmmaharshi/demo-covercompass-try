import { TRACK, trackOf } from '../lib/liveBoard.js'

const STATE_TEXT = { done: 'done', now: 'now', halted: 'stopped here', next: 'not yet' }

/** How far one task has come, from the request to the live website. */
export function Track({ task }) {
  const { index, halted } = trackOf(task)
  const finished = index === TRACK.length - 1
  const stateOf = (step) => {
    if (step < index || (finished && step === index)) return 'done'
    if (step > index) return 'next'
    return halted ? 'halted' : 'now'
  }
  return (
    <ol className="ct-track" aria-label="Progress">
      {TRACK.map((label, step) => (
        <li key={label} className={`is-${stateOf(step)}${step === index ? ' is-current' : ''}`}>
          <span>{label}</span>
          <span className="sr-only">, {STATE_TEXT[stateOf(step)]}</span>
        </li>
      ))}
    </ol>
  )
}
