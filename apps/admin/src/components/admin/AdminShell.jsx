import { useEffect, useMemo, useState } from 'react'
import AdminNav from './AdminNav'
import GuidedTour from './GuidedTour'
import {
  ONBOARDING_COMPLETED_KEY,
  ONBOARDING_DISMISSED_KEY,
  ONBOARDING_PROGRESS_KEY,
  TOUR_STEPS_BY_ROUTE,
} from '../../lib/onboarding'

export default function AdminShell({
  title,
  subtitle,
  actions,
  activeRoute,
  children,
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isTourOpen, setIsTourOpen] = useState(false)
  const steps = useMemo(() => TOUR_STEPS_BY_ROUTE[activeRoute] || [], [activeRoute])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false)
        setIsTourOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!steps.length) return
    const completed = localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true'
    const dismissed = localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true'
    if (!completed && !dismissed) {
      setIsTourOpen(true)
      localStorage.setItem(ONBOARDING_PROGRESS_KEY, activeRoute)
    }
  }, [activeRoute, steps.length])

  const closeSidebar = () => setIsSidebarOpen(false)
  const startTour = () => {
    localStorage.removeItem(ONBOARDING_DISMISSED_KEY)
    localStorage.setItem(ONBOARDING_PROGRESS_KEY, activeRoute)
    setIsTourOpen(true)
  }

  return (
    <main className={`admin-shell${isSidebarOpen ? ' sidebar-open' : ''}`}>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <strong>Админ-панель ботсада</strong>
          <span className="admin-sub">Управление заявками и расписанием</span>
        </div>
        <AdminNav activeRoute={activeRoute} onNavigate={closeSidebar} />
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setIsSidebarOpen((value) => !value)}
            aria-label="Открыть навигацию"
          >
            ☰
          </button>
          <div className="admin-topbar-title">
            <h1>{title}</h1>
            {subtitle ? <p className="admin-sub">{subtitle}</p> : null}
          </div>
          <div className="admin-topbar-actions">
            <button type="button" className="btn" onClick={startTour}>Показать, как работать</button>
            {actions}
          </div>
        </header>

        <div className="admin-content">
          {children}
        </div>
      </div>

      {isSidebarOpen ? <button type="button" className="sidebar-backdrop" onClick={closeSidebar} aria-label="Закрыть навигацию" /> : null}
      <GuidedTour
        open={isTourOpen}
        steps={steps}
        storageKey={ONBOARDING_COMPLETED_KEY}
        onClose={() => {
          localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true')
          setIsTourOpen(false)
        }}
        onDone={() => {
          localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true')
          localStorage.removeItem(ONBOARDING_DISMISSED_KEY)
          setIsTourOpen(false)
        }}
      />
    </main>
  )
}
