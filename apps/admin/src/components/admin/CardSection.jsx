export default function CardSection({ title, subtitle, helper, actions, children, className = '' }) {
  return (
    <section className={`panel card-section ${className}`.trim()}>
      {(title || subtitle || actions) && (
        <div className="card-section-header">
          <div>
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <p className="admin-sub">{subtitle}</p> : null}
            {helper ? <p className="admin-sub">{helper}</p> : null}
          </div>
          {actions ? <div className="card-actions">{actions}</div> : null}
        </div>
      )}
      {children}
    </section>
  )
}
