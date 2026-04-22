import { useEffect, useState } from 'react'
import AdminNav from './AdminNav'
import useMediaQuery from '../../lib/useMediaQuery'

export default function AdminShell({
  title,
  subtitle,
  actions,
  activeRoute,
  children,
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const isCompactLayout = useMediaQuery('(max-width: 980px)')
  const isMobileLayout = useMediaQuery('(max-width: 640px)')

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    setIsSidebarOpen(false)
  }, [activeRoute, isCompactLayout])

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    if (!isCompactLayout || !isSidebarOpen) return undefined

    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = overflow
    }
  }, [isCompactLayout, isSidebarOpen])

  const closeSidebar = () => setIsSidebarOpen(false)

  return (
    <main className={`admin-shell${isSidebarOpen ? ' sidebar-open' : ''}${isMobileLayout ? ' admin-shell-mobile' : ''}`}>
      {isMobileLayout && !isSidebarOpen ? (
        <button
          type="button"
          className="mobile-nav-toggle"
          onClick={() => setIsSidebarOpen(true)}
          aria-label="Открыть навигацию"
        >
          ☰
        </button>
      ) : null}

      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <strong>Админ-панель ботсада</strong>
          <span className="admin-sub">Управление заявками и расписанием</span>
        </div>
        <AdminNav activeRoute={activeRoute} onNavigate={closeSidebar} />
        {isMobileLayout ? <div className="admin-sidebar-actions">{actions}</div> : null}
      </aside>

      <div className={`admin-main${isMobileLayout ? ' admin-main-mobile' : ''}`}>
        {!isMobileLayout ? (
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
            <div className="admin-topbar-actions">{actions}</div>
          </header>
        ) : null}

        <div className="admin-content">
          {children}
        </div>
      </div>

      {isSidebarOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Закрыть навигацию"
        />
      ) : null}
    </main>
  )
}
