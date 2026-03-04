import { useEffect, useState } from 'react'
import AdminNav from './AdminNav'

export default function AdminShell({ title, subtitle, actions, activeRoute, children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsSidebarOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const closeSidebar = () => setIsSidebarOpen(false)

  return (
    <main className={`admin-shell${isSidebarOpen ? ' sidebar-open' : ''}`}>
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <strong>Админ-панель ботсада</strong>
          <span className="admin-sub">Управление записями и расписанием</span>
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
          {actions ? <div className="admin-topbar-actions">{actions}</div> : null}
        </header>

        <div className="admin-content">{children}</div>
      </div>

      {isSidebarOpen ? <button type="button" className="sidebar-backdrop" onClick={closeSidebar} aria-label="Закрыть навигацию" /> : null}
    </main>
  )
}
