import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'

const STATUS_LIST = ['', 'PENDING', 'CONFIRMED', 'CANCELED']

function formatDate(value) {
  return new Date(value).toLocaleString('ru-RU')
}

export default function BookingsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()
      if (status) params.set('status', status)
      if (date) params.set('date', date)
      const query = params.toString()

      const data = await authFetch(`/api/admin/bookings${query ? `?${query}` : ''}`)
      setItems(data.items || [])
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearToken()
        navigate('/login')
        return
      }
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [status, date, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(load)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [load, navigate])

  const stats = useMemo(() => {
    const v = { PENDING: 0, CONFIRMED: 0, CANCELED: 0 }
    for (const row of items) v[row.status] += 1
    return v
  }, [items])

  const setBookingStatus = async (id, nextStatus) => {
    try {
      await authFetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  return (
    <main className="admin-page">
      <section className="admin-card">
        <header className="admin-header">
          <h1>Бронирования</h1>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/schedules">Слоты</Link>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

        <div className="stats-row">
          <span>Новые: {stats.PENDING}</span>
          <span>Подтверждено: {stats.CONFIRMED}</span>
          <span>Отменено: {stats.CANCELED}</span>
        </div>

        <div className="filters-row">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_LIST.map((v) => <option key={v || 'all'} value={v}>{v || 'Все статусы'}</option>)}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button type="button" className="btn btn-primary" onClick={load}>Применить</button>
        </div>

        {error && <p className="admin-error">{error}</p>}
        {loading && <p>Загрузка...</p>}

        {!loading && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Создано</th>
                  <th>Клиент</th>
                  <th>Экскурсия</th>
                  <th>Слот</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{item.fullName}<div className="muted">{item.email}</div></td>
                    <td>{item.schedule.tourType.name}</td>
                    <td>{new Date(item.schedule.date).toLocaleDateString('ru-RU')} {item.schedule.startTime}</td>
                    <td>{item.status}</td>
                    <td className="actions">
                      <button onClick={() => setBookingStatus(item.id, 'CONFIRMED')}>Подтвердить</button>
                      <button onClick={() => setBookingStatus(item.id, 'CANCELED')}>Отменить</button>
                      <button onClick={() => setBookingStatus(item.id, 'PENDING')}>Сброс</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}