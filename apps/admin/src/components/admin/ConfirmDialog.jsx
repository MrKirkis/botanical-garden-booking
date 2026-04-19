export default function ConfirmDialog({
  open,
  title,
  message,
  helper,
  onConfirm,
  onCancel,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  danger = false,
}) {
  if (!open) return null

  return (
    <div className="modal-backdrop">
      <section className="modal-card modal-sm modal-card-mobile-sheet">
        <h3>{title}</h3>
        <p className="admin-sub">{message}</p>
        {helper ? <p className="admin-sub">{helper}</p> : null}
        <div className="filters-row">
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`.trim()} onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            {cancelLabel}
          </button>
        </div>
      </section>
    </div>
  )
}
