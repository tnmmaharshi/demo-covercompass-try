/** Arrow, Home and End keys move between the tabs of a tablist, activating each one. */
export function handleTabListKeys(event) {
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')]
  const current = tabs.indexOf(document.activeElement)
  const next = (current + 1) % tabs.length
  const previous = (current - 1 + tabs.length) % tabs.length
  // The main tabs are a column on a computer and a row on a phone.
  const target = {
    ArrowRight: next,
    ArrowDown: next,
    ArrowLeft: previous,
    ArrowUp: previous,
    Home: 0,
    End: tabs.length - 1,
  }[event.key]
  if (current === -1 || target === undefined) return
  event.preventDefault()
  tabs[target].focus()
  tabs[target].click()
}
