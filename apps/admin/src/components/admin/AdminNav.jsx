import { NavLink } from 'react-router-dom'

const NAV_ITEMS = [
  { key: 'bookings', to: '/bookings', label: 'Заявки' },
  { key: 'day-management', to: '/day-management', label: 'Управление днями' },
  { key: 'schedules', to: '/schedules', label: 'Экскурсии' },
  { key: 'tour-types', to: '/tour-types', label: 'Типы экскурсий' },
]

export default function AdminNav({ activeRoute, onNavigate }) {
  return (
    <nav className="admin-nav" aria-label="Основная навигация админки">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          className={`admin-nav-link${activeRoute === item.key ? ' active' : ''}`}
          onClick={onNavigate}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
