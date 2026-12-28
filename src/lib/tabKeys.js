/** Arrow, Home and End keys move between the tabs of a tablist, activating each one. */
export function handleTabListKeys(event) {
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')]
  const current = tabs.indexOf(document.activeElement)
  const target = {
    ArrowRight: (current + 1) % tabs.length,
    ArrowLeft: (current - 1 + tabs.length) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  }[event.key]
  if (current === -1 || target === undefined) return
  event.preventDefault()
  tabs[target].focus()
  tabs[target].click()
}
