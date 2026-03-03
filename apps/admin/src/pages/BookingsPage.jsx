import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'

const STATUS_LIST = ['', 'PENDING', 'CONFIRMED', 'CANCELED']
const STATUS_LABEL = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  CANCELED: 'Отменена',
}

const EMPTY_EDITOR = {
  id: '',
  fullName: '',
  phone: '',
  participants: 1,
  concessionType: 'NONE',
  visitType: 'STANDARD',
  status: 'PENDING',
  scheduleId: '',
  allowTourTypeChange: false,
}

function formatDateTime(value) {
  return new Date(value).toLocaleString('ru-RU')
}

function formatSchedule(value, startTime) {
  const day = new Date(value).toLocaleDateString('ru-RU')
  return `${day} ${startTime}`
}

export default function BookingsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(EMPTY_EDITOR)
  const [editing, setEditing] = useState(false)
  const [candidateSlots, setCandidateSlots] = useState([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)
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

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return items
    return items.filter((item) => {
      const fields = [item.fullName, item.phone, item.id, item.schedule?.tourType?.name]
      return fields.some((value) => String(value || '').toLowerCase().includes(term))
    })
  }, [items, search])

  const stats = useMemo(() => {
    const base = { total: items.length, PENDING: 0, CONFIRMED: 0, CANCELED: 0 }
    for (const row of items) base[row.status] += 1
    return base
  }, [items])

  const loadCandidates = useCallback(async (booking, allowTypeChange = false) => {
    setLoadingCandidates(true)
    try {
      const params = new URLSearchParams()
      params.set('excludeScheduleId', booking.schedule.id)
      if (!allowTypeChange) params.set('tourTypeId', String(booking.schedule.tourType.id))
      const data = await authFetch(`/api/admin/slots/candidates?${params.toString()}`)
      setCandidateSlots(data.items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingCandidates(false)
    }
  }, [])

  const openEditor = (booking) => {
    setEditor({
      id: booking.id,
      fullName: booking.fullName,
      phone: booking.phone,
      participants: booking.participants,
      concessionType: booking.concessionType,
      visitType: booking.visitType,
      status: booking.status,
      scheduleId: booking.schedule.id,
      allowTourTypeChange: false,
    })
    setEditing(true)
    loadCandidates(booking, false)
  }

  const closeEditor = () => {
    setEditing(false)
    setEditor(EMPTY_EDITOR)
    setCandidateSlots([])
  }

  const saveEditor = async () => {
    setError('')
    try {
      await authFetch(`/api/admin/bookings/${editor.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editor.fullName,
          phone: editor.phone,
          participants: Number(editor.participants),
          concessionType: editor.concessionType,
          visitType: editor.visitType,
          status: editor.status,
          scheduleId: editor.scheduleId,
          allowTourTypeChange: editor.allowTourTypeChange,
        }),
      })
      closeEditor()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const setBookingStatus = async (id, nextStatus) => {
    setError('')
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
          <div>
            <h1>Бронирования</h1>
            <p className="admin-sub">Полное редактирование и перенос между слотами.</p>
          </div>
          <div className="top-nav">
            <Link to="/bookings" className="active">Брони</Link>
            <Link to="/day-management">Управление днями</Link>
            <Link to="/schedules">Слоты</Link>
            <Link to="/tour-types">Типы экскурсий</Link>
            <button type="button" className="btn" onClick={load}>Обновить</button>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

        <div className="stats-grid">
          <article className="stat-card"><span>Всего заявок</span><strong>{stats.total}</strong></article>
          <article className="stat-card"><span>Ожидают</span><strong>{stats.PENDING}</strong></article>
          <article className="stat-card"><span>Подтверждены</span><strong>{stats.CONFIRMED}</strong></article>
          <article className="stat-card"><span>Отменены</span><strong>{stats.CANCELED}</strong></article>
        </div>

        <div className="filters-row filters-row--wide">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_LIST.map((value) => (
              <option key={value || 'ALL'} value={value}>{value ? STATUS_LABEL[value] : 'Все статусы'}</option>
            ))}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input type="text" placeholder="Поиск: имя, телефон, ID, тип" value={search} onChange={(e) => setSearch(e.target.value)} />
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
                  <th>Участники</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateTime(item.createdAt)}</td>
                    <td><div>{item.fullName}</div><div className="muted">{item.phone}</div></td>
                    <td>{item.schedule.tourType.name}</td>
                    <td>{formatSchedule(item.schedule.date, item.schedule.startTime)}</td>
                    <td>{item.participants}</td>
                    <td><span className={`status-badge status-${item.status.toLowerCase()}`}>{STATUS_LABEL[item.status] || item.status}</span></td>
                    <td className="actions">
                      <button className="btn btn-primary" onClick={() => openEditor(item)}>Редактировать</button>
                      <button className="btn" onClick={() => setBookingStatus(item.id, 'PENDING')}>Сброс</button>
                      <button className="btn btn-success" onClick={() => setBookingStatus(item.id, 'CONFIRMED')}>Подтв.</button>
                      <button className="btn btn-danger" onClick={() => setBookingStatus(item.id, 'CANCELED')}>Отмена</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop">
          <section className="modal-card">
            <header className="admin-header">
              <h3>Редактирование брони</h3>
              <button className="btn" type="button" onClick={closeEditor}>Закрыть</button>
            </header>

            <div className="filters-row filters-row--wide">
              <input type="text" value={editor.fullName} onChange={(e) => setEditor((v) => ({ ...v, fullName: e.target.value }))} placeholder="ФИО" />
              <input type="tel" value={editor.phone} onChange={(e) => setEditor((v) => ({ ...v, phone: e.target.value }))} placeholder="Телефон" />
              <input type="number" min="1" max="500" value={editor.participants} onChange={(e) => setEditor((v) => ({ ...v, participants: e.target.value }))} />
              <select value={editor.concessionType} onChange={(e) => setEditor((v) => ({ ...v, concessionType: e.target.value }))}>
                <option value="NONE">Без льготы</option>
                <option value="STUDENT">Студент</option>
                <option value="SENIOR">Пенсионер</option>
              </select>
              <select value={editor.visitType} onChange={(e) => setEditor((v) => ({ ...v, visitType: e.target.value }))}>
                <option value="STANDARD">Обычное</option>
                <option value="PRIVATE">Индивидуальное</option>
              </select>
              <select value={editor.status} onChange={(e) => setEditor((v) => ({ ...v, status: e.target.value }))}>
                <option value="PENDING">Ожидает</option>
                <option value="CONFIRMED">Подтверждена</option>
                <option value="CANCELED">Отменена</option>
              </select>
            </div>

            <div className="filters-row filters-row--wide">
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={editor.allowTourTypeChange}
                  onChange={(e) => {
                    const next = e.target.checked
                    setEditor((v) => ({ ...v, allowTourTypeChange: next }))
                    const booking = items.find((item) => item.id === editor.id)
                    if (booking) loadCandidates(booking, next)
                  }}
                />
                Разрешить смену типа экскурсии при переносе
              </label>
              {loadingCandidates && <span className="muted">Загрузка доступных слотов...</span>}
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th></th>
                    <th>Дата</th>
                    <th>Время</th>
                    <th>Тип</th>
                    <th>Свободно</th>
                  </tr>
                </thead>
                <tbody>
                  {candidateSlots.map((slot) => (
                    <tr key={slot.id}>
                      <td>
                        <input
                          type="radio"
                          checked={editor.scheduleId === slot.id}
                          onChange={() => setEditor((v) => ({ ...v, scheduleId: slot.id }))}
                        />
                      </td>
                      <td>{new Date(slot.date).toLocaleDateString('ru-RU')}</td>
                      <td>{slot.startTime}</td>
                      <td>{slot.tourTypeName}</td>
                      <td>{slot.freeSpots}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="filters-row">
              <button className="btn btn-primary" type="button" onClick={saveEditor}>Сохранить изменения</button>
              <button className="btn" type="button" onClick={closeEditor}>Отмена</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
