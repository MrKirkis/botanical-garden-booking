export default function ActionCard({ item, onOpen }) {
  return (
    <article className="action-card">
      <span className={`action-priority priority-${item.priority || 'normal'}`}>{item.priorityLabel || 'Задача'}</span>
      <h4>{item.title}</h4>
      <p className="admin-sub">{item.hint}</p>
      <div className="action-card-footer">
        <strong>{item.count}</strong>
        <button type="button" className="btn btn-primary" onClick={onOpen}>
          {item.ctaLabel || 'Открыть'}
        </button>
      </div>
    </article>
  )
}
