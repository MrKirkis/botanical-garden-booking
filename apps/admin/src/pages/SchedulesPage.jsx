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

function monthRange(dateStr) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date()
  const start = new Date(base.getFullYear(), base.getMonth(), 1)
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 0)
  const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { dateFrom: toKey(start), dateTo: toKey(end) }
}

const DEFAULT_CREATE = {
  date: '',
  startTime: '10:00',
  tourTypeId: '',
  capacity: 15,
  priceBase: 1200,
}

const DEFAULT_RANGE = {
  dateFrom: '',
  dateTo: '',
  weekdays: [1, 2, 3, 4, 5],
  times: '10:00,12:00,14:00',
  tourTypeId: '',
  capacity: 15,
  priceBase: 1200,
  skipExisting: true,
}

const DEFAULT_COPY = {
  sourceWeekStart: '',
  weeksForward: 4,
  includeTourTypeIds: [],
  skipExisting: true,
}

const DEFAULT_BLOCK = {
  date: '',
  tourTypeId: '',
  reason: '',
}

export default function SchedulesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [tourTypes, setTourTypes] = useState([])
  const [dateBlocks, setDateBlocks] = useState([])
  const [date, setDate] = useState('')
  const [tourTypeId, setTourTypeId] = useState('')
  const [drafts, setDrafts] = useState({})
  const [createForm, setCreateForm] = useState(DEFAULT_CREATE)
  const [rangeForm, setRangeForm] = useState(DEFAULT_RANGE)
  const [copyForm, setCopyForm] = useState(DEFAULT_COPY)
  const [blockForm, setBlockForm] = useState(DEFAULT_BLOCK)
  const [bulkResult, setBulkResult] = useState(null)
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

  const loadBlocks = useCallback(async () => {
    const { dateFrom, dateTo } = monthRange(date)
    const params = new URLSearchParams({ dateFrom, dateTo })
    const data = await authFetch(`/api/admin/date-blocks?${params.toString()}`)
    setDateBlocks(data.items || [])
  }, [date])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadTours(), loadSchedules(), loadBlocks()])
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
  }, [loadTours, loadSchedules, loadBlocks, navigate])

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

    setError('')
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

  const createSchedule = async () => {
    try {
      await authFetch('/api/admin/schedules', {
        method: 'POST',
        body: JSON.stringify({
          date: createForm.date,
          startTime: createForm.startTime,
          tourTypeId: Number(createForm.tourTypeId),
          capacity: Number(createForm.capacity),
          priceBase: Number(createForm.priceBase),
        }),
      })
      setCreateForm(DEFAULT_CREATE)
      await loadAll()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteSchedule = async (id) => {
    if (!window.confirm('Удалить слот? Активные брони будут автоматически отменены.')) return
    try {
      const result = await authFetch(`/api/admin/schedules/${id}`, { method: 'DELETE' })
      await loadAll()
      setError('')
      setBulkResult({
        createdCount: 0,
        skippedExisting: 0,
        skippedBlocked: 0,
        message: `Слот удален. Отменено бронирований: ${result.canceledBookingsCount}`,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  const createBulkRange = async () => {
    try {
      const payload = {
        dateFrom: rangeForm.dateFrom,
        dateTo: rangeForm.dateTo,
        weekdays: rangeForm.weekdays,
        times: String(rangeForm.times)
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        tourTypeId: Number(rangeForm.tourTypeId),
        capacity: Number(rangeForm.capacity),
        priceBase: Number(rangeForm.priceBase),
        skipExisting: Boolean(rangeForm.skipExisting),
      }
      const result = await authFetch('/api/admin/schedules/bulk/range', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setBulkResult(result)
      await loadAll()
    } catch (err) {
      setError(err.message)
    }
  }

  const createBulkCopy = async () => {
    try {
      const payload = {
        sourceWeekStart: copyForm.sourceWeekStart,
        weeksForward: Number(copyForm.weeksForward),
        includeTourTypeIds: copyForm.includeTourTypeIds.length ? copyForm.includeTourTypeIds.map(Number) : undefined,
        skipExisting: Boolean(copyForm.skipExisting),
      }
      const result = await authFetch('/api/admin/schedules/bulk/copy-week', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setBulkResult(result)
      await loadAll()
    } catch (err) {
      setError(err.message)
    }
  }

  const createDateBlock = async () => {
    try {
      await authFetch('/api/admin/date-blocks', {
        method: 'POST',
        body: JSON.stringify({
          date: blockForm.date,
          tourTypeId: blockForm.tourTypeId ? Number(blockForm.tourTypeId) : undefined,
          reason: blockForm.reason || undefined,
        }),
      })
      setBlockForm(DEFAULT_BLOCK)
      await loadBlocks()
    } catch (err) {
      setError(err.message)
    }
  }

  const toggleBlock = async (block) => {
    try {
      await authFetch(`/api/admin/date-blocks/${block.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !block.isActive }),
      })
      await loadBlocks()
    } catch (err) {
      setError(err.message)
    }
  }

  const removeBlock = async (blockId) => {
    if (!window.confirm('Удалить блокировку?')) return
    try {
      await authFetch(`/api/admin/date-blocks/${blockId}`, { method: 'DELETE' })
      await loadBlocks()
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
            <h1>Слоты и расписание</h1>
            <p className="admin-sub">CRUD слотов, массовое создание и блокировки дат.</p>
          </div>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/schedules" className="active">Слоты</Link>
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

        <section className="panel-grid">
          <article className="panel">
            <h3>Создать слот</h3>
            <div className="filters-row">
              <input type="date" value={createForm.date} onChange={(e) => setCreateForm((v) => ({ ...v, date: e.target.value }))} />
              <input type="time" value={createForm.startTime} onChange={(e) => setCreateForm((v) => ({ ...v, startTime: e.target.value }))} />
              <select value={createForm.tourTypeId} onChange={(e) => setCreateForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
                <option value="">Вид экскурсии</option>
                {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input type="number" min="1" max="10000" value={createForm.capacity} onChange={(e) => setCreateForm((v) => ({ ...v, capacity: e.target.value }))} />
              <input type="number" min="0" max="100000" value={createForm.priceBase} onChange={(e) => setCreateForm((v) => ({ ...v, priceBase: e.target.value }))} />
              <button className="btn btn-primary" type="button" onClick={createSchedule}>Создать</button>
            </div>
          </article>

          <article className="panel">
            <h3>Массовое создание: диапазон</h3>
            <div className="filters-row">
              <input type="date" value={rangeForm.dateFrom} onChange={(e) => setRangeForm((v) => ({ ...v, dateFrom: e.target.value }))} />
              <input type="date" value={rangeForm.dateTo} onChange={(e) => setRangeForm((v) => ({ ...v, dateTo: e.target.value }))} />
              <select value={rangeForm.tourTypeId} onChange={(e) => setRangeForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
                <option value="">Вид экскурсии</option>
                {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input type="text" value={rangeForm.times} onChange={(e) => setRangeForm((v) => ({ ...v, times: e.target.value }))} placeholder="10:00,12:00,14:00" />
              <label className="inline-check"><input type="checkbox" checked={rangeForm.skipExisting} onChange={(e) => setRangeForm((v) => ({ ...v, skipExisting: e.target.checked }))} />Пропускать существующие</label>
              <button className="btn btn-primary" type="button" onClick={createBulkRange}>Создать массово</button>
            </div>
            <div className="weekday-row">
              {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                <label key={day} className="inline-check">
                  <input
                    type="checkbox"
                    checked={rangeForm.weekdays.includes(day)}
                    onChange={(e) => setRangeForm((v) => ({
                      ...v,
                      weekdays: e.target.checked ? [...v.weekdays, day].sort((a, b) => a - b) : v.weekdays.filter((x) => x !== day),
                    }))}
                  />
                  {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][day - 1]}
                </label>
              ))}
            </div>
          </article>

          <article className="panel">
            <h3>Массовое создание: копирование недели</h3>
            <div className="filters-row">
              <input type="date" value={copyForm.sourceWeekStart} onChange={(e) => setCopyForm((v) => ({ ...v, sourceWeekStart: e.target.value }))} />
              <input type="number" min="1" max="52" value={copyForm.weeksForward} onChange={(e) => setCopyForm((v) => ({ ...v, weeksForward: e.target.value }))} />
              <label className="inline-check"><input type="checkbox" checked={copyForm.skipExisting} onChange={(e) => setCopyForm((v) => ({ ...v, skipExisting: e.target.checked }))} />Пропускать существующие</label>
              <button className="btn btn-primary" type="button" onClick={createBulkCopy}>Копировать неделю</button>
            </div>
            <div className="weekday-row">
              {tourTypes.map((type) => (
                <label key={type.id} className="inline-check">
                  <input
                    type="checkbox"
                    checked={copyForm.includeTourTypeIds.includes(type.id)}
                    onChange={(e) => setCopyForm((v) => ({
                      ...v,
                      includeTourTypeIds: e.target.checked
                        ? [...v.includeTourTypeIds, type.id]
                        : v.includeTourTypeIds.filter((x) => x !== type.id),
                    }))}
                  />
                  {type.name}
                </label>
              ))}
            </div>
          </article>

          <article className="panel">
            <h3>Блокировки дат</h3>
            <div className="filters-row">
              <input type="date" value={blockForm.date} onChange={(e) => setBlockForm((v) => ({ ...v, date: e.target.value }))} />
              <select value={blockForm.tourTypeId} onChange={(e) => setBlockForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
                <option value="">Глобально (все типы)</option>
                {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input type="text" value={blockForm.reason} onChange={(e) => setBlockForm((v) => ({ ...v, reason: e.target.value }))} placeholder="Причина (опционально)" />
              <button className="btn btn-primary" type="button" onClick={createDateBlock}>Добавить блокировку</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Тип</th>
                    <th>Причина</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {dateBlocks.map((block) => (
                    <tr key={block.id}>
                      <td>{new Date(block.date).toLocaleDateString('ru-RU')}</td>
                      <td>{block.tourType?.name || 'Глобально'}</td>
                      <td>{block.reason || '-'}</td>
                      <td>{block.isActive ? 'Активна' : 'Отключена'}</td>
                      <td className="actions">
                        <button className="btn" type="button" onClick={() => toggleBlock(block)}>{block.isActive ? 'Отключить' : 'Включить'}</button>
                        <button className="btn btn-danger" type="button" onClick={() => removeBlock(block.id)}>Удалить</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>

        <div className="filters-row filters-row--wide">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <select value={tourTypeId} onChange={(e) => setTourTypeId(e.target.value)}>
            <option value="">Все виды экскурсий</option>
            {tourTypes.map((item) => (<option key={item.id} value={item.id}>{item.name}</option>))}
          </select>
          <button type="button" className="btn btn-primary" onClick={loadAll}>Применить</button>
        </div>

        {bulkResult && (
          <p className="admin-sub">
            {bulkResult.message || `Создано: ${bulkResult.createdCount}, пропущено существующих: ${bulkResult.skippedExisting}, пропущено по блокировкам: ${bulkResult.skippedBlocked}`}
          </p>
        )}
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
