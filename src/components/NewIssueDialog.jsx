import { useLayoutEffect, useRef } from 'react'
import { PROJECTS } from '../data/mockData.js'

export function NewIssueDialog({ onCreate, onClose }) {
  const dialogRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const handleSubmit = (event) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (data.title.trim()) onCreate(data)
  }

  return (
    <dialog
      ref={dialogRef}
      className="ct-issue-dialog"
      aria-labelledby="new-issue-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <form onSubmit={handleSubmit}>
        <h2 id="new-issue-title">New issue</h2>

        <label>
          What do you want done?
          <input
            name="title"
            required
            maxLength={120}
            pattern=".*\S.*"
            title="Enter at least one word"
            placeholder="Add a dark mode switch"
          />
        </label>

        <label>
          Details (each line becomes a requirement)
          <textarea
            name="description"
            rows={4}
            maxLength={2000}
            placeholder={'The switch is in the header\nThe choice is remembered after a refresh'}
          />
        </label>

        <div className="ct-form-row">
          <label>
            Project
            <select name="project" defaultValue="Platform">
              {PROJECTS.filter((item) => item !== 'All').map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Risk
            <select name="tier" defaultValue="">
              <option value="">Let the Architect decide</option>
              <option value="T0">T0: very low</option>
              <option value="T1">T1: normal</option>
              <option value="T2">T2: needs your approval</option>
            </select>
          </label>
        </div>

        <div className="ct-form-actions">
          <button type="button" className="ct-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="ct-btn is-primary">
            Create and start agents
          </button>
        </div>
      </form>
    </dialog>
  )
}
