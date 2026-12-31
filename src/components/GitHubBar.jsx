import { ConnectDialog } from './ConnectDialog.jsx'
import { PageHead } from './PageHead.jsx'
import { WebsiteTaskDialog } from './WebsiteTaskDialog.jsx'

/** Heading, main action and messages, the same on every tab that uses the real GitHub. */
export function GitHubBar({ site, title, children }) {
  const { token, loadError, busy, message, dialog, setDialog } = site
  return (
    <>
      <PageHead
        title={title}
        actions={
          <>
            {token && (
              <button type="button" className="ct-btn" onClick={site.refresh}>
                Refresh
              </button>
            )}
            <button type="button" className="ct-btn is-primary" onClick={() => setDialog(token ? 'task' : 'connect')}>
              New website task
            </button>
          </>
        }
      >
        {children}
      </PageHead>

      {!token && (
        <section className="ct-connect" aria-labelledby="connect-heading">
          <div>
            <h2 id="connect-heading">Connect GitHub to start</h2>
            <p>Then you can see your tasks, start new ones and publish them. You do this once.</p>
          </div>
          <button type="button" className="ct-btn" onClick={() => setDialog('connect')}>
            Connect GitHub
          </button>
        </section>
      )}
      {loadError && (
        <p className="ct-notice is-bad" role="alert">
          {loadError}
        </p>
      )}
      <p className={`ct-notice ${message?.bad ? 'is-bad' : 'is-good'}`} role="status">
        {busy ? 'Working…' : message?.text}
      </p>

      {dialog === 'connect' && <ConnectDialog onConnect={site.connect} onClose={() => setDialog(null)} />}
      {dialog === 'task' && <WebsiteTaskDialog onCreate={site.startTask} onClose={() => setDialog(null)} />}
    </>
  )
}
