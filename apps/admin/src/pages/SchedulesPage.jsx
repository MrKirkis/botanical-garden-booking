import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import DatePickerField from '../components/admin/DatePickerField'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import AdminShell from '../components/admin/AdminShell'
import RowActionsMenu from '../components/admin/RowActionsMenu'

const BOOKING_STATUS_LABEL = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  CANCELED: 'Отменена',
}

function localDateKey(value) {
  const d = new Date(value)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function SchedulesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [tourTypes, setTourTypes] = useState([])
  const [date, setDate] = useState('')
  const [tourTypeId, setTourTypeId] = useState('')
  const [drafts, setDrafts] = useState({})
  const [selectedSchedule, setSelectedSchedule] = useState(null)
  const [scheduleBookings, setScheduleBookings] = useState([])
  const [loadingScheduleBookings, setLoadingScheduleBookings] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    helper: '',
    onConfirm: null,
    danger: false,
    confirmLabel: 'Подтвердить',
  })

  const loadTours = useCallback(async () => {
    const data = await authFetch('/api/tours')
    setTourTypes(data.items || [])
  }, [])

  const loadSchedules = useCallback(async () => {
    const params = new URLSearchParams()
    if (date) params.set('date', date)
    if (tourTypeId) params.set('tourTypeId', tourTypeId)
    const data = await authFetch(`/api/admin/schedules${params.toString() ? `?${params.toString()}` : ''}`)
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
  }, [loadSchedules, loadTours, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadAll)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadAll, navigate])

  useEffect(() => {
    setSelectedSchedule(null)
    setScheduleBookings([])
    setLoadingScheduleBookings(false)
  }, [date, tourTypeId])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const row of items) {
      const key = localDateKey(row.date)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(row)
    }
    return [...map.entries()]
  }, [items])

  const kpiItems = useMemo(() => {
    const totalSchedules = items.length
    const totalCapacity = items.reduce((sum, item) => sum + Number(item.capacity || 0), 0)
    const totalBooked = items.reduce((sum, item) => sum + Number(item.bookedCount || 0), 0)
    return [
      { label: 'Экскурсий', value: totalSchedules },
      { label: 'Всего мест', value: totalCapacity },
      { label: 'Занятые места', value: totalBooked },
      { label: 'Свободные места', value: Math.max(totalCapacity - totalBooked, 0) },
    ]
  }, [items])

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }))
  }

  const save = async (item) => {
    const draft = drafts[item.id] || {}
    const capacity = Number(draft.capacity ?? item.capacity)
    const priceBase = Number(draft.priceBase ?? item.priceBase)

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
      setError('Вместимость должна быть от 1 до 10000')
      return
    }

    if (!Number.isFinite(priceBase) || priceBase < 0 || priceBase > 100000) {
      setError('Цена должна быть от 0 до 100000')
      return
    }

    try {
      await authFetch(`/api/admin/schedules/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ capacity, priceBase }),
      })
      setMessage('Экскурсия обновлена')
      await loadSchedules()
    } catch (err) {
      setError(err.message)
    }
  }

  const askRemove = (item) => {
    setConfirmState({
      open: true,
      title: 'Удаление экскурсии',
      message: `Экскурсия ${item.startTime} · ${item.tourType.name} будет удалена без восстановления.`,
      helper: 'Используйте удаление только для ошибочно созданных экскурсий. Для массовых изменений переходите в «Управление днями».',
      confirmLabel: 'Удалить экскурсию',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        try {
          await authFetch(`/api/admin/schedules/${item.id}`, { method: 'DELETE' })
          if (selectedSchedule?.id === item.id) {
            setSelectedSchedule(null)
            setScheduleBookings([])
          }
          setMessage('Экскурсия удалена')
          await loadSchedules()
        } catch (err) {
          setError(err.message)
        }
      },
    })
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  const closeScheduleBookings = () => {
    setSelectedSchedule(null)
    setScheduleBookings([])
    setLoadingScheduleBookings(false)
  }

  const openScheduleBookings = async (item) => {
    setSelectedSchedule(item)
    setScheduleBookings([])
    setLoadingScheduleBookings(true)

    try {
      const params = new URLSearchParams({ scheduleId: String(item.id) })
      const data = await authFetch(`/api/admin/bookings?${params.toString()}`)
      setScheduleBookings(data.items || [])
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearToken()
        navigate('/login')
        return
      }
      setError(err.message)
    } finally {
      setLoadingScheduleBookings(false)
    }
  }

  return (
    <AdminShell
      title="Экскурсии"
      subtitle="Точечное редактирование экскурсии по дате, времени, цене и вместимости."
      activeRoute="schedules"
      actions={
        <>
          <button className="btn" type="button" onClick={loadAll}>Обновить</button>
          <button className="btn" type="button" onClick={logout}>Выход</button>
        </>
      }
    >
      <section className="admin-workspace">
        <CardSection
          title="Когда использовать этот экран"
          helper="Подходит для точечных правок одной экскурсии: цена, вместимость и удаление."
          className="screen-helper"
          tourId="schedules-helper"
        >
          <p className="admin-sub">Если нужно массово управлять днями, диапазонами и блокировками, используйте «Управление днями».</p>
        </CardSection>

        <KpiCards items={kpiItems} loading={loading} />

        <CardSection
          title="Фильтры"
          helper="Сначала сузьте список по дате и типу экскурсии, затем откройте нужную строку."
          tourId="schedules-filters"
        >
          <div className="filters-row">
            <DatePickerField value={date} onChange={setDate} />
            <select value={tourTypeId} onChange={(e) => setTourTypeId(e.target.value)}>
              <option value="">Все типы экскурсий</option>
              {tourTypes.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <button type="button" className="btn btn-primary" onClick={loadAll}>Применить</button>
          </div>
        </CardSection>

        <InlineAlert type="success" message={message} onClose={() => setMessage('')} autoHideMs={4000} />
        <InlineAlert type="error" message={error} onClose={() => setError('')} autoHideMs={5000} />
        {loading && <p>Загрузка...</p>}

        {!loading && (
          <CardSection
            title="Список экскурсий"
            subtitle={`Найдено дат: ${grouped.length}`}
            helper="Главное действие в строке — сохранить изменения. Удаление доступно через меню действий."
            tourId="schedules-list"
          >
            {!grouped.length && <p className="admin-sub">По текущим фильтрам экскурсий не найдено.</p>}
            {grouped.map(([groupDate, rows]) => (
              <section key={groupDate} className="schedule-group">
                <div className="card-section-header">
                  <div>
                    <h3>{new Date(groupDate).toLocaleDateString('ru-RU')}</h3>
                    <p className="admin-sub">Редактируйте вместимость и цену прямо в таблице.</p>
                  </div>
                </div>
                <div className="table-wrap table-wrap--responsive">
                  <table className="table table--stack-mobile">
                    <thead>
                      <tr>
                        <th>Время</th>
                        <th>Тип экскурсии</th>
                        <th>Занято мест</th>
                        <th>Вместимость</th>
                        <th>Свободно</th>
                        <th>Цена</th>
                        <th>Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((item) => {
                        const currentCapacity = Number(drafts[item.id]?.capacity ?? item.capacity)
                        return (
                          <tr key={item.id}>
                            <td data-label="Время">
                              <button className="table-link-button" type="button" onClick={() => openScheduleBookings(item)}>
                                {item.startTime}
                              </button>
                            </td>
                            <td data-label="Тип экскурсии">{item.tourType.name}</td>
                            <td data-label="Занято мест">{item.bookedCount}</td>
                            <td data-label="Вместимость">
                              <input
                                type="number"
                                min="1"
                                max="10000"
                                value={drafts[item.id]?.capacity ?? item.capacity}
                                onChange={(e) => updateDraft(item.id, 'capacity', e.target.value)}
                              />
                            </td>
                            <td data-label="Свободно">{Math.max(currentCapacity - Number(item.bookedCount || 0), 0)}</td>
                            <td data-label="Цена">
                              <input
                                type="number"
                                min="0"
                                max="100000"
                                value={drafts[item.id]?.priceBase ?? Number(item.priceBase)}
                                onChange={(e) => updateDraft(item.id, 'priceBase', e.target.value)}
                              />
                            </td>
                            <td data-label="Действия" className="table-cell-actions">
                              <div className="actions">
                                <button className="btn btn-primary" type="button" onClick={() => save(item)}>Сохранить</button>
                                <RowActionsMenu
                                  label="Действия"
                                  actions={[
                                    { key: 'bookings', label: 'Показать заявки', onClick: () => openScheduleBookings(item) },
                                    { key: 'remove', label: 'Удалить экскурсию', danger: true, onClick: () => askRemove(item) },
                                  ]}
                                />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </CardSection>
        )}
      </section>

      {selectedSchedule && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={closeScheduleBookings}>
          <section className="modal-card modal-card-lg modal-card-mobile-full" onClick={(e) => e.stopPropagation()}>
            <div className="card-section-header">
              <div>
                <h3>Заявки на экскурсию</h3>
                <p className="admin-sub">
                  {new Date(selectedSchedule.date).toLocaleDateString('ru-RU')} · {selectedSchedule.startTime} · {selectedSchedule.tourType.name}
                </p>
              </div>
              <button className="btn" type="button" onClick={closeScheduleBookings}>Закрыть</button>
            </div>

            {loadingScheduleBookings && <p className="admin-sub">Загрузка заявок...</p>}
            {!loadingScheduleBookings && !scheduleBookings.length && <p className="admin-sub">На эту экскурсию пока никто не записался.</p>}

            {!loadingScheduleBookings && scheduleBookings.length > 0 && (
              <div className="table-wrap table-wrap--responsive">
                <table className="table table--stack-mobile">
                  <thead>
                    <tr>
                      <th>Клиент</th>
                      <th>Телефон</th>
                      <th>Участники</th>
                      <th>Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scheduleBookings.map((booking) => (
                      <tr key={booking.id}>
                        <td data-label="Клиент">{booking.fullName}</td>
                        <td data-label="Телефон">{booking.phone}</td>
                        <td data-label="Участники">{booking.participants}</td>
                        <td data-label="Статус">{BOOKING_STATUS_LABEL[booking.status] || booking.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        helper={confirmState.helper}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm || (() => setConfirmState((v) => ({ ...v, open: false })))}
        onCancel={() => setConfirmState((v) => ({ ...v, open: false }))}
      />
    </AdminShell>
  )
}
