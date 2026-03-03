export default function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="admin-header page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="admin-sub">{subtitle}</p>}
      </div>
      {actions ? <div className="top-nav">{actions}</div> : null}
    </header>
  )
}
