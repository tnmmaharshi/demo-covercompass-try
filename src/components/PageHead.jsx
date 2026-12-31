export function PageHead({ title, actions, children }) {
  return (
    <header className="ct-page-head">
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      {actions && <div className="ct-actions">{actions}</div>}
    </header>
  )
}
