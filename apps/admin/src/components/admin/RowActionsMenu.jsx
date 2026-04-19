import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import useMediaQuery from '../../lib/useMediaQuery'

export default function RowActionsMenu({ actions = [], label = 'Действия' }) {
  const [open, setOpen] = useState(false)
  const [dropdownStyle, setDropdownStyle] = useState(null)
  const rootRef = useRef(null)
  const dropdownRef = useRef(null)
  const isSmallScreen = useMediaQuery('(max-width: 640px)')

  useEffect(() => {
    const onClick = (event) => {
      const clickedTrigger = rootRef.current?.contains(event.target)
      const clickedDropdown = dropdownRef.current?.contains(event.target)
      if (!clickedTrigger && !clickedDropdown) setOpen(false)
    }

    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  useEffect(() => {
    if (!open || isSmallScreen) {
      setDropdownStyle(null)
      return undefined
    }

    const updatePosition = () => {
      const triggerRect = rootRef.current?.getBoundingClientRect()
      const dropdownHeight = dropdownRef.current?.offsetHeight || 0
      const dropdownWidth = Math.max(dropdownRef.current?.offsetWidth || 0, 220)

      if (!triggerRect) return

      const viewportPadding = 8
      const fitsBelow = triggerRect.bottom + 6 + dropdownHeight <= window.innerHeight - viewportPadding
      const top = fitsBelow
        ? triggerRect.bottom + 6
        : Math.max(viewportPadding, triggerRect.top - dropdownHeight - 6)
      const left = Math.min(
        Math.max(viewportPadding, triggerRect.right - dropdownWidth),
        window.innerWidth - dropdownWidth - viewportPadding,
      )

      setDropdownStyle({
        position: 'fixed',
        top: `${top}px`,
        left: `${left}px`,
        minWidth: `${dropdownWidth}px`,
      })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isSmallScreen, open])

  const dropdownButtons = actions.map((action) => (
    <button
      key={action.key}
      type="button"
      className={`btn ${action.danger ? 'btn-danger' : ''}`.trim()}
      onClick={() => {
        setOpen(false)
        action.onClick?.()
      }}
    >
      {action.label}
    </button>
  ))

  return (
    <div className="row-actions-menu" ref={rootRef}>
      <button type="button" className="btn" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {label}
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        isSmallScreen ? (
          <div className="row-actions-sheet-layer">
            <button
              type="button"
              className="row-actions-sheet-backdrop"
              onClick={() => setOpen(false)}
              aria-label="Закрыть меню действий"
            />
            <div className="row-actions-dropdown row-actions-sheet" ref={dropdownRef}>
              <div className="row-actions-sheet-header">
                <strong>{label}</strong>
              </div>
              {dropdownButtons}
              <button type="button" className="btn" onClick={() => setOpen(false)}>
                Закрыть
              </button>
            </div>
          </div>
        ) : (
          <div className="row-actions-dropdown" ref={dropdownRef} style={dropdownStyle || undefined}>
            {dropdownButtons}
          </div>
        ),
        document.body,
      )}
    </div>
  )
}
