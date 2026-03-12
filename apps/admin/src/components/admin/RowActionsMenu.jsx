import { useEffect, useRef, useState } from 'react'

export default function RowActionsMenu({ actions = [], label = 'Действия' }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    const onClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="row-actions-menu" ref={rootRef} data-tour-id="bookings-row-actions">
      <button type="button" className="btn" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {label}
      </button>
      {open && (
        <div className="row-actions-dropdown">
          {actions.map((action) => (
            <button
              key={action.key}
              type="button"
              className={`btn ${action.danger ? 'btn-danger' : ''}`}
              onClick={() => {
                setOpen(false)
                action.onClick?.()
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
