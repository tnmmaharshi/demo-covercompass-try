const STATUS = {
  working: ['AI working', 'busy'],
  question: ['Needs your answer', 'warn'],
  failed: ['AI could not finish', 'bad'],
  built: ['Ready to preview', 'warn'],
  checking: ['Checking', 'busy'],
  'needs-checks': ['Checks not started', 'warn'],
  'checks-failed': ['Checks failed', 'bad'],
  ready: ['Ready to publish', 'good'],
  'not-started': ['Not started', 'idle'],
}

export function StatusBadge({ task: { status, isWebsite } }) {
  const [label, tone] = STATUS[status]
  return (
    <span className={`ct-web-status is-${tone}`}>
      {status === 'ready' && !isWebsite ? 'Ready to merge' : label}
    </span>
  )
}
