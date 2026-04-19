export default function KpiCards({ items, loading = false }) {
  return (
    <div className="stats-grid">
      {items.map((item) => (
        <article key={item.label} className="stat-card">
          <span>{item.label}</span>
          {loading ? (
            <strong className="stat-card-skeleton" aria-hidden="true" />
          ) : (
            <strong>{item.value}</strong>
          )}
        </article>
      ))}
    </div>
  )
}
