export default function StickyBulkBar({ selectedCount, children }) {
  if (!selectedCount) return null

  return (
    <div className="sticky-bulk-bar">
      <div className="sticky-bulk-inner">
        <strong>Выбрано заявок: {selectedCount}</strong>
        <div className="filters-row">{children}</div>
      </div>
    </div>
  )
}
