import { useEffect, useRef } from 'react'
import { handleTabListKeys } from '../lib/tabKeys.js'

export function Sidebar({ tabs, activeTab, onSelect, connected, onDisconnect }) {
  const activeRef = useRef(null)

  // On a phone the tabs scroll sideways, so the open one is brought into view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [activeTab])

  return (
    <header className="ct-side">
      <div className="ct-brand">
        <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
          <path d="M7 5h18l-3 9H10z" className="is-glass" />
          <path d="M12 14h8l2 14H10z" className="is-tower" />
        </svg>
        <span>Control Tower</span>
      </div>
      <nav className="ct-tabs" aria-label="Control tower views">
        <div role="tablist" aria-label="Control tower views" onKeyDown={handleTabListKeys}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={activeTab === tab.id ? activeRef : null}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls="view-panel"
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={tab.reference ? 'is-reference' : undefined}
              onClick={() => onSelect(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>
      {connected && (
        <div className="ct-connection">
          <p>GitHub is connected</p>
          <button type="button" onClick={onDisconnect}>
            Disconnect GitHub
          </button>
        </div>
      )}
    </header>
  )
}
