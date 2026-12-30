import { useState } from 'react'
import { REPO, TOKEN_URL } from '../lib/github.js'
import { ModalDialog } from './ModalDialog.jsx'

export function ConnectDialog({ onConnect, onClose }) {
  const [error, setError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const token = data.get('token').trim()
    if (/^(github_pat_|ghp_)\w+$/.test(token)) onConnect(token, data.get('remember') === 'on')
    else setError('This is not a GitHub token. It starts with "github_pat_".')
  }

  return (
    <ModalDialog labelledBy="connect-title" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <h2 id="connect-title">Connect GitHub</h2>
        <p className="ct-form-text">
          The dashboard needs a token to start tasks and publish for you. You do this once.
        </p>
        <ol className="ct-form-text">
          <li>
            <a href={TOKEN_URL} target="_blank" rel="noopener noreferrer">
              Create a token on GitHub
            </a>
            . The permissions are already filled in.
          </li>
          <li>
            Under <strong>Repository access</strong>, choose <strong>Only select repositories</strong> and pick{' '}
            <strong>{REPO.split('/')[1]}</strong>.
          </li>
          <li>Generate it, copy it, and paste it here.</li>
        </ol>
        <label>
          GitHub token
          <input name="token" type="password" required autoComplete="off" spellCheck="false" aria-describedby="token-error" />
        </label>
        <p id="token-error" className="ct-form-error" role="alert">
          {error}
        </p>
        <label className="ct-check-label">
          <input name="remember" type="checkbox" />
          Remember on this computer
        </label>
        <p className="ct-form-text">
          The token stays in this browser and is sent only to GitHub. Do not remember it on a shared computer.
        </p>
        <div className="ct-form-actions">
          <button type="button" className="ct-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="ct-btn is-primary">
            Connect
          </button>
        </div>
      </form>
    </ModalDialog>
  )
}
