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
  const [tourTypes, setTourTypes] = useState([])
  const [date, setDate] = useState('')
  const [tourTypeId, setTourTypeId] = useState('')
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadTours = useCallback(async () => {
    const data = await authFetch('/api/tours')
    setTourTypes(data.items || [])
  }, [])

  const loadSchedules = useCallback(async () => {
    const params = new URLSearchParams()
    if (date) params.set('date', date)
    if (tourTypeId) params.set('tourTypeId', tourTypeId)
    const query = params.toString()
    const data = await authFetch(`/api/admin/schedules${query ? `?${query}` : ''}`)
    setItems(data.items || [])
  }, [date, tourTypeId])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadTours(), loadSchedules()])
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
  }, [loadTours, loadSchedules, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadAll)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadAll, navigate])

  const grouped = useMemo(() => groupByDate(items), [items])

  const stats = useMemo(() => {
    const totalSlots = items.length
    const totalCapacity = items.reduce((sum, item) => sum + Number(item.capacity || 0), 0)
    const totalBooked = items.reduce((sum, item) => sum + Number(item.bookedCount || 0), 0)
    const free = Math.max(0, totalCapacity - totalBooked)
    return { totalSlots, totalCapacity, totalBooked, free }
  }, [items])

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }))
  }

  const save = async (item) => {
    const draft = drafts[item.id] || {}
    const capacity = Number(draft.capacity ?? item.capacity)
    const priceBase = Number(draft.priceBase ?? item.priceBase)

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
      setError('Вместимость должна быть целым числом от 1 до 10000')
      return
    }
    if (!Number.isFinite(priceBase) || priceBase < 0 || priceBase > 100000) {
      setError('Цена должна быть в диапазоне от 0 до 100000')
      return
    }

    try {
      await authFetch(`/api/admin/schedules/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ capacity, priceBase }),
      })
      await loadSchedules()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteSchedule = async (id) => {
    if (!window.confirm('Удалить слот? Активные брони будут отменены автоматически.')) return
    try {
      await authFetch(`/api/admin/schedules/${id}`, { method: 'DELETE' })
      await loadSchedules()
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
          <div>
            <h1>Слоты</h1>
            <p className="admin-sub">Управление существующими слотами.</p>
          </div>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/day-management">Управление днями</Link>
            <Link to="/schedules" className="active">Слоты</Link>
            <Link to="/tour-types">Типы экскурсий</Link>
            <button type="button" className="btn" onClick={loadAll}>Обновить</button>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

        <div className="stats-grid">
          <article className="stat-card"><span>Слотов</span><strong>{stats.totalSlots}</strong></article>
          <article className="stat-card"><span>Всего мест</span><strong>{stats.totalCapacity}</strong></article>
          <article className="stat-card"><span>Занято</span><strong>{stats.totalBooked}</strong></article>
          <article className="stat-card"><span>Свободно</span><strong>{stats.free}</strong></article>
        </div>

        <div className="filters-row filters-row--wide">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <select value={tourTypeId} onChange={(e) => setTourTypeId(e.target.value)}>
            <option value="">Все виды экскурсий</option>
            {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <button type="button" className="btn btn-primary" onClick={loadAll}>Применить</button>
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
                    <th>Свободно</th>
                    <th>Цена</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => {
                    const currentCapacity = Number(drafts[item.id]?.capacity ?? item.capacity)
                    const freeSpots = Math.max(0, currentCapacity - Number(item.bookedCount || 0))
                    return (
                      <tr key={item.id}>
                        <td>{item.startTime}</td>
                        <td>{item.tourType.name}</td>
                        <td>{item.bookedCount}</td>
                        <td><input type="number" min="1" max="10000" value={drafts[item.id]?.capacity ?? item.capacity} onChange={(e) => updateDraft(item.id, 'capacity', e.target.value)} /></td>
                        <td>{freeSpots}</td>
                        <td><input type="number" min="0" max="100000" value={drafts[item.id]?.priceBase ?? Number(item.priceBase)} onChange={(e) => updateDraft(item.id, 'priceBase', e.target.value)} /></td>
                        <td className="actions">
                          <button className="btn btn-primary" type="button" onClick={() => save(item)}>Сохранить</button>
                          <button className="btn btn-danger" type="button" onClick={() => deleteSchedule(item.id)}>Удалить</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </section>
    </main>
  )
}
