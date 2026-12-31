import { useState } from 'react'

export function SitePreview({ url, title }) {
  const [phone, setPhone] = useState(false)
  const [version, setVersion] = useState(0)

  return (
    <div className="ct-preview">
      <div className="ct-preview-bar">
        <div className="ct-segments" role="group" aria-label="Preview size">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
            Computer
          </button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
            Phone
          </button>
        </div>
        <span className="ct-address">{new URL(url).host}</span>
        <div className="ct-actions">
          <button type="button" className="ct-btn" onClick={() => setVersion(version + 1)}>
            Reload preview
          </button>
          <a className="ct-btn" href={url} target="_blank" rel="noopener noreferrer">
            Open in a new tab
          </a>
        </div>
      </div>
      <div className="ct-screen">
      <iframe
        key={version}
        className={phone ? 'is-phone' : ''}
        src={url}
        title={title}
        sandbox="allow-scripts allow-same-origin allow-forms"
      />
      </div>
    </div>
  )
}
