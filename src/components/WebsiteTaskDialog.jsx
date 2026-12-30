import { ModalDialog } from './ModalDialog.jsx'

export function WebsiteTaskDialog({ onCreate, onClose }) {
  const handleSubmit = (event) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (data.title.trim()) onCreate(data)
  }

  return (
    <ModalDialog labelledBy="website-task-title" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <h2 id="website-task-title">New website task</h2>
        <label>
          What should change?
          <input name="title" required maxLength={120} pattern=".*\S.*" title="Enter at least one word" placeholder="Add a contact form" />
        </label>
        <label>
          Details
          <textarea
            name="details"
            rows={5}
            maxLength={4000}
            placeholder={'On the contact page, ask for a name, an email and a message.\nPut it under the opening hours.'}
          />
        </label>
        <p className="ct-form-text">The text and the website files are sent to a free AI on OpenRouter, so do not write passwords or private details.</p>
        <div className="ct-form-actions">
          <button type="button" className="ct-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="ct-btn is-primary">
            Start the AI
          </button>
        </div>
      </form>
    </ModalDialog>
  )
}
