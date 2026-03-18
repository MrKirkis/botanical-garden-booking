import { useEffect, useMemo, useState } from 'react'

function getTooltipStyle(rect, placement) {
  if (!rect) return {}

  const gap = 12
  const cardWidth = Math.min(340, window.innerWidth - 24)
  if (placement === 'left') {
    return {
      top: Math.max(rect.top + window.scrollY, 12),
      left: Math.max(rect.left + window.scrollX - cardWidth - gap, 12),
    }
  }
  if (placement === 'right') {
    return {
      top: Math.max(rect.top + window.scrollY, 12),
      left: Math.min(rect.right + window.scrollX + gap, window.scrollX + window.innerWidth - cardWidth - 12),
    }
  }
  if (placement === 'top') {
    return {
      top: Math.max(rect.top + window.scrollY - 170 - gap, 12),
      left: Math.min(rect.left + window.scrollX, window.scrollX + window.innerWidth - cardWidth - 12),
    }
  }
  return {
    top: rect.bottom + window.scrollY + gap,
    left: Math.min(rect.left + window.scrollX, window.scrollX + window.innerWidth - cardWidth - 12),
  }
}

export default function GuidedTour({ open, steps = [], onClose, onDone, storageKey }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [rect, setRect] = useState(null)

  const step = steps[stepIndex]
  const progressLabel = useMemo(() => `${stepIndex + 1}/${steps.length}`, [stepIndex, steps.length])

  useEffect(() => {
    if (!open) return
    setStepIndex(0)
  }, [open])

  useEffect(() => {
    if (!open || !step?.target) return

    const sync = () => {
      const el = document.querySelector(step.target)
      if (!el) {
        setRect(null)
        return
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      const nextRect = el.getBoundingClientRect()
      setRect(nextRect)
    }

    sync()
    window.addEventListener('resize', sync)
    window.addEventListener('scroll', sync, true)
    return () => {
      window.removeEventListener('resize', sync)
      window.removeEventListener('scroll', sync, true)
    }
  }, [open, step])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !step) return null

  const tooltipStyle = getTooltipStyle(rect, step.placement)
  const spotlightStyle = rect
    ? {
      top: rect.top + window.scrollY - 6,
      left: rect.left + window.scrollX - 6,
      width: rect.width + 12,
      height: rect.height + 12,
    }
    : null

  const next = () => {
    const last = stepIndex >= steps.length - 1
    if (last) {
      if (storageKey) localStorage.setItem(storageKey, 'true')
      onDone?.()
      return
    }
    setStepIndex((value) => value + 1)
  }

  return (
    <div className="tour-overlay" role="dialog" aria-modal="true">
      {spotlightStyle ? <div className="tour-spotlight" style={spotlightStyle} /> : null}
      <section className="tour-card" style={tooltipStyle}>
        <div className="tour-card-header">
          <strong>{step.title}</strong>
          <span className="muted">{progressLabel}</span>
        </div>
        <p className="admin-sub">{step.text}</p>
        <div className="filters-row">
          <button type="button" className="btn btn-primary" onClick={next}>{step.actionLabel || 'Дальше'}</button>
          {stepIndex > 0 ? <button type="button" className="btn" onClick={() => setStepIndex((value) => value - 1)}>Назад</button> : null}
          <button type="button" className="btn" onClick={onClose}>Пропустить</button>
        </div>
      </section>
    </div>
  )
}
