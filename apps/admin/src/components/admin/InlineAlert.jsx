import { useEffect } from 'react'

export default function InlineAlert({ type = 'info', message, onClose, autoHideMs = 0 }) {
  useEffect(() => {
    if (!message || !autoHideMs || !onClose) return undefined
    const timer = window.setTimeout(onClose, autoHideMs)
    return () => window.clearTimeout(timer)
  }, [message, onClose, autoHideMs])

  if (!message) return null
  return <p className={`inline-alert inline-alert-${type}`}>{message}</p>
}
