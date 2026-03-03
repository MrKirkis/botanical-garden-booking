import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'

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

const DEFAULT_DELETE_DAY = {
  date: '',
  removeBlocks: true,
}

export default function DayManagementPage() {
  const navigate = useNavigate()
  const [tourTypes, setTourTypes] = useState([])
  const [dateBlocks, setDateBlocks] = useState([])
  const [currentMonthDate, setCurrentMonthDate] = useState('')
  const [createForm, setCreateForm] = useState(DEFAULT_CREATE)
  const [rangeForm, setRangeForm] = useState(DEFAULT_RANGE)
  const [copyForm, setCopyForm] = useState(DEFAULT_COPY)
  const [blockForm, setBlockForm] = useState(DEFAULT_BLOCK)
  const [deleteDayForm, setDeleteDayForm] = useState(DEFAULT_DELETE_DAY)
  const [operationResult, setOperationResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadTours = useCallback(async () => {
    const data = await authFetch('/api/tours')
    setTourTypes(data.items || [])
  }, [])

  const loadBlocks = useCallback(async () => {
    const { dateFrom, dateTo } = monthRange(currentMonthDate)
    const params = new URLSearchParams({ dateFrom, dateTo })
    const data = await authFetch(`/api/admin/date-blocks?${params.toString()}`)
    setDateBlocks(data.items || [])
  }, [currentMonthDate])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadTours(), loadBlocks()])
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
  }, [loadTours, loadBlocks, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadAll)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadAll, navigate])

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
      setOperationResult({ message: 'Слот создан' })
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
        times: String(rangeForm.times).split(',').map((v) => v.trim()).filter(Boolean),
        tourTypeId: Number(rangeForm.tourTypeId),
        capacity: Number(rangeForm.capacity),
        priceBase: Number(rangeForm.priceBase),
        skipExisting: Boolean(rangeForm.skipExisting),
      }
      const result = await authFetch('/api/admin/schedules/bulk/range', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setOperationResult(result)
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
      setOperationResult(result)
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteDay = async () => {
    if (!deleteDayForm.date) {
      setError('Выберите дату для удаления')
      return
    }
    if (!window.confirm('Удалить все слоты выбранного дня? Активные брони будут отменены.')) return

    try {
      const params = new URLSearchParams({
        date: deleteDayForm.date,
        removeBlocks: String(deleteDayForm.removeBlocks),
      })
      const result = await authFetch(`/api/admin/schedules/by-date?${params.toString()}`, {
        method: 'DELETE',
      })
      setOperationResult(result)
      await loadBlocks()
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
            <h1>Управление днями</h1>
            <p className="admin-sub">Создание, массовое планирование и удаление слотов по датам.</p>
          </div>
          <div className="top-nav">
            <Link to="/bookings">Брони</Link>
            <Link to="/day-management" className="active">Управление днями</Link>
            <Link to="/schedules">Слоты</Link>
            <Link to="/tour-types">Типы экскурсий</Link>
            <button type="button" className="btn" onClick={loadAll}>Обновить</button>
            <button type="button" className="btn" onClick={logout}>Выход</button>
          </div>
        </header>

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
            <h3>Удаление дня</h3>
            <p className="admin-sub">Удалит все слоты дня. Активные бронирования будут переведены в отмененные.</p>
            <div className="filters-row">
              <input type="date" value={deleteDayForm.date} onChange={(e) => setDeleteDayForm((v) => ({ ...v, date: e.target.value }))} />
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={deleteDayForm.removeBlocks}
                  onChange={(e) => setDeleteDayForm((v) => ({ ...v, removeBlocks: e.target.checked }))}
                />
                Удалять блокировки этой даты
              </label>
              <button className="btn btn-danger" type="button" onClick={deleteDay}>Удалить день</button>
            </div>
          </article>

          <article className="panel">
            <h3>Блокировки дат</h3>
            <div className="filters-row">
              <input type="month" value={currentMonthDate ? currentMonthDate.slice(0, 7) : ''} onChange={(e) => setCurrentMonthDate(`${e.target.value}-01`)} />
              <button className="btn" type="button" onClick={loadBlocks}>Показать месяц</button>
            </div>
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
                        <button className="btn" type="button" onClick={() => toggleBlock(block)}>
                          {block.isActive ? 'Отключить' : 'Включить'}
                        </button>
                        <button className="btn btn-danger" type="button" onClick={() => removeBlock(block.id)}>Удалить</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>

        {operationResult && (
          <p className="admin-sub">
            {operationResult.message || `Создано: ${operationResult.createdCount || 0}, пропущено существующих: ${operationResult.skippedExisting || 0}, пропущено по блокировкам: ${operationResult.skippedBlocked || 0}, удалено слотов: ${operationResult.deletedSchedulesCount || 0}, отменено броней: ${operationResult.canceledBookingsCount || 0}, удалено блокировок: ${operationResult.deletedDateBlocksCount || 0}`}
          </p>
        )}
        {error && <p className="admin-error">{error}</p>}
        {loading && <p>Загрузка...</p>}
      </section>
    </main>
  )
}
