import { ConnectDialog } from './ConnectDialog.jsx'
import { WebsiteTaskDialog } from './WebsiteTaskDialog.jsx'

/** Heading, connection buttons and messages, the same on every tab that uses the real GitHub. */
export function GitHubBar({ site, title, children }) {
  const { token, loadError, busy, message, dialog, setDialog } = site
  return (
    <>
      <section className="ct-card ct-web-top" aria-labelledby="github-bar-heading">
        <div>
          <h2 id="github-bar-heading">{title}</h2>
          <p>{children}</p>
        </div>
        <div className="ct-web-actions">
          {token && (
            <button type="button" className="ct-btn" onClick={site.refresh}>
              Refresh
            </button>
          )}
          {token ? (
            <button type="button" className="ct-btn" onClick={site.disconnect}>
              Disconnect GitHub
            </button>
          ) : (
            <button type="button" className="ct-btn" onClick={() => setDialog('connect')}>
              Connect GitHub
            </button>
          )}
          <button type="button" className="ct-btn is-primary" onClick={() => setDialog(token ? 'task' : 'connect')}>
            New website task
          </button>
        </div>
      </section>

      {!token && (
        <p className="ct-web-notice">Connect GitHub to see the tasks, start new ones and publish.</p>
      )}
      {loadError && (
        <p className="ct-web-notice is-bad" role="alert">
          {loadError}
        </p>
      )}
      <p className={`ct-web-message ${message?.bad ? 'is-bad' : ''}`} role="status">
        {busy ? 'Working…' : message?.text}
      </p>

      {dialog === 'connect' && <ConnectDialog onConnect={site.connect} onClose={() => setDialog(null)} />}
      {dialog === 'task' && <WebsiteTaskDialog onCreate={site.startTask} onClose={() => setDialog(null)} />}
    </>
  )
}
