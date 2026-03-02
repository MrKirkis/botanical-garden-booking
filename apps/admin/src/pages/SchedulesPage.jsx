import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'

function localDateKey(value) {
  const d = new Date(value)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function groupByDate(rows) {
  const map = new Map()
  for (const row of rows) {
    const key = localDateKey(row.date)
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(row)
  }
  return [...map.entries()]
}

export default function SchedulesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [date, setDate] = useState('')
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const q = date ? `?date=${date}` : ''
      const data = await authFetch(`/api/admin/schedules${q}`)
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
  }, [date, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(load)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [load, navigate])

  const grouped = useMemo(() => groupByDate(items), [items])

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }))
  }

  const save = async (item) => {
    const d = drafts[item.id] || {}
    const capacity = Number(d.capacity ?? item.capacity)
    const priceBase = Number(d.priceBase ?? item.priceBase)

    try {
      await authFetch(`/api/admin/schedules/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ capacity, priceBase }),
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
          <h1>Слоты и расписание</h1>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/schedules">Слоты</Link>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

        <div className="filters-row">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button type="button" className="btn btn-primary" onClick={load}>Применить</button>
        </div>

        {error && <p className="admin-error">{error}</p>}
        {loading && <p>Загрузка...</p>}

        {!loading && grouped.map(([groupDate, rows]) => (
          <section key={groupDate} className="schedule-group">
            <h2>{new Date(groupDate).toLocaleDateString('ru-RU')}</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Время</th>
                    <th>Тип</th>
                    <th>Забронировано</th>
                    <th>Вместимость</th>
                    <th>Цена</th>
                    <th>Сохранить</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.startTime}</td>
                      <td>{item.tourType.name}</td>
                      <td>{item.bookedCount}</td>
                      <td><input type="number" min="1" value={drafts[item.id]?.capacity ?? item.capacity} onChange={(e) => updateDraft(item.id, 'capacity', e.target.value)} /></td>
                      <td><input type="number" min="0" value={drafts[item.id]?.priceBase ?? Number(item.priceBase)} onChange={(e) => updateDraft(item.id, 'priceBase', e.target.value)} /></td>
                      <td><button onClick={() => save(item)}>Сохранить</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </section>
    </main>
  )
}