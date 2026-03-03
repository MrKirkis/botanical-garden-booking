import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import PageHeader from '../components/admin/PageHeader'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import DatePickerField from '../components/admin/DatePickerField'
import TimePickerField from '../components/admin/TimePickerField'
import CalendarBoard from '../components/admin/CalendarBoard'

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

function toDateKey(value) {
  const d = new Date(value)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function DayManagementPage() {
  const navigate = useNavigate()
  const lastCalendarRangeRef = useRef({ from: '', to: '' })
  const [tourTypes, setTourTypes] = useState([])
  const [calendarSlots, setCalendarSlots] = useState([])
  const [calendarBlocks, setCalendarBlocks] = useState([])
  const [calendarRange, setCalendarRange] = useState({ from: '', to: '' })
  const [createForm, setCreateForm] = useState(DEFAULT_CREATE)
  const [rangeForm, setRangeForm] = useState(DEFAULT_RANGE)
  const [copyForm, setCopyForm] = useState(DEFAULT_COPY)
  const [blockForm, setBlockForm] = useState(DEFAULT_BLOCK)
  const [deleteDayForm, setDeleteDayForm] = useState(DEFAULT_DELETE_DAY)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', onConfirm: null, danger: false, confirmLabel: 'Подтвердить' })
  const [operationResult, setOperationResult] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadTours = useCallback(async () => {
    const data = await authFetch('/api/tours')
    setTourTypes(data.items || [])
  }, [])

  const loadCalendar = useCallback(async (from, to, tourTypeId) => {
    if (!from || !to) return
    const params = new URLSearchParams({ from, to })
    if (tourTypeId) params.set('tourTypeId', String(tourTypeId))
    const data = await authFetch(`/api/admin/calendar?${params.toString()}`)
    setCalendarSlots(data.slots || [])
    setCalendarBlocks((data.dateBlocks || []).filter((row) => row.isActive))
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await loadTours()
      if (calendarRange.from && calendarRange.to) {
        await loadCalendar(calendarRange.from, calendarRange.to)
      }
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
  }, [loadTours, loadCalendar, calendarRange, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadAll)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadAll, navigate])

  const kpiItems = useMemo(() => {
    const slots = calendarSlots.length
    const blocks = calendarBlocks.length
    const booked = calendarSlots.reduce((sum, slot) => sum + Number(slot.bookedCount || 0), 0)
    const capacity = calendarSlots.reduce((sum, slot) => sum + Number(slot.capacity || 0), 0)
    return [
      { label: 'Слоты в периоде', value: slots },
      { label: 'Активные блокировки', value: blocks },
      { label: 'Занятые места', value: booked },
      { label: 'Свободные места', value: Math.max(capacity - booked, 0) },
    ]
  }, [calendarSlots, calendarBlocks])

  const calendarEvents = useMemo(() => {
    const slotEvents = calendarSlots.map((slot) => ({
      id: `slot:${slot.id}`,
      title: `${slot.startTime} · ${slot.tourType.name}`,
      start: `${toDateKey(slot.date)}T${slot.startTime}`,
      allDay: false,
      className: 'fc-event-slot',
      extendedProps: { kind: 'slot', slot },
    }))

    const blockEvents = calendarBlocks.map((block) => ({
      id: `block:${block.id}`,
      title: `Блокировка${block.tourType ? ` · ${block.tourType.name}` : ''}`,
      start: toDateKey(block.date),
      allDay: true,
      className: 'fc-event-block',
      extendedProps: { kind: 'block', block },
    }))

    return [...slotEvents, ...blockEvents]
  }, [calendarSlots, calendarBlocks])

  const refreshCalendarRange = useCallback(async () => {
    if (!calendarRange.from || !calendarRange.to) return
    await loadCalendar(calendarRange.from, calendarRange.to)
  }, [calendarRange.from, calendarRange.to, loadCalendar])

  const runWithHandling = async (fn, successMessage = '') => {
    setError('')
    try {
      const result = await fn()
      if (successMessage) setOperationResult(successMessage)
      await refreshCalendarRange()
      return result
    } catch (err) {
      setError(err.message)
      throw err
    }
  }

  const createSchedule = async () => {
    await runWithHandling(async () => {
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
    }, 'Слот создан')
  }

  const createBulkRange = async () => {
    const result = await runWithHandling(async () => {
      return authFetch('/api/admin/schedules/bulk/range', {
        method: 'POST',
        body: JSON.stringify({
          dateFrom: rangeForm.dateFrom,
          dateTo: rangeForm.dateTo,
          weekdays: rangeForm.weekdays,
          times: String(rangeForm.times).split(',').map((v) => v.trim()).filter(Boolean),
          tourTypeId: Number(rangeForm.tourTypeId),
          capacity: Number(rangeForm.capacity),
          priceBase: Number(rangeForm.priceBase),
          skipExisting: Boolean(rangeForm.skipExisting),
        }),
      })
    })
    setOperationResult(`Создано: ${result.createdCount}, пропущено существующих: ${result.skippedExisting}, пропущено блокировок: ${result.skippedBlocked}`)
  }

  const createBulkCopy = async () => {
    const result = await runWithHandling(async () => {
      return authFetch('/api/admin/schedules/bulk/copy-week', {
        method: 'POST',
        body: JSON.stringify({
          sourceWeekStart: copyForm.sourceWeekStart,
          weeksForward: Number(copyForm.weeksForward),
          includeTourTypeIds: copyForm.includeTourTypeIds.length ? copyForm.includeTourTypeIds.map(Number) : undefined,
          skipExisting: Boolean(copyForm.skipExisting),
        }),
      })
    })
    setOperationResult(`Создано: ${result.createdCount}, пропущено существующих: ${result.skippedExisting}, пропущено блокировок: ${result.skippedBlocked}`)
  }

  const deleteDay = async () => {
    if (!deleteDayForm.date) {
      setError('Выберите дату для удаления')
      return
    }
    setConfirmState({
      open: true,
      title: 'Удаление дня',
      message: 'Будут удалены все слоты за дату. Активные брони перейдут в отмененные.',
      confirmLabel: 'Удалить день',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        const params = new URLSearchParams({
          date: deleteDayForm.date,
          removeBlocks: String(deleteDayForm.removeBlocks),
        })
        const result = await runWithHandling(() => authFetch(`/api/admin/schedules/by-date?${params.toString()}`, { method: 'DELETE' }))
        setOperationResult(`Удалено слотов: ${result.deletedSchedulesCount}, отменено броней: ${result.canceledBookingsCount}, удалено блокировок: ${result.deletedDateBlocksCount}`)
      },
    })
  }

  const createDateBlock = async () => {
    await runWithHandling(async () => {
      await authFetch('/api/admin/date-blocks', {
        method: 'POST',
        body: JSON.stringify({
          date: blockForm.date,
          tourTypeId: blockForm.tourTypeId ? Number(blockForm.tourTypeId) : undefined,
          reason: blockForm.reason || undefined,
        }),
      })
      setBlockForm(DEFAULT_BLOCK)
    }, 'Блокировка добавлена')
  }

  const onCalendarDateClick = useCallback((info) => {
    const date = toDateKey(info.date)
    setCreateForm((prev) => ({ ...prev, date }))
    setDeleteDayForm((prev) => ({ ...prev, date }))
    setOperationResult(`Выбрана дата ${date} для операций`)
  }, [])

  const onCalendarEventClick = useCallback((info) => {
    const props = info.event.extendedProps || {}
    if (props.kind === 'slot') {
      setSelectedEvent({
        kind: 'slot',
        id: props.slot.id,
        date: toDateKey(props.slot.date),
        startTime: props.slot.startTime,
        tourTypeName: props.slot.tourType.name,
        capacity: props.slot.capacity,
        priceBase: Number(props.slot.priceBase),
      })
      return
    }
    if (props.kind === 'block') {
      setSelectedEvent({
        kind: 'block',
        id: props.block.id,
        date: toDateKey(props.block.date),
        isActive: props.block.isActive,
        reason: props.block.reason || '',
        tourTypeName: props.block.tourType?.name || 'Глобально',
      })
    }
  }, [])

  const updateSelectedSlot = async () => {
    if (!selectedEvent || selectedEvent.kind !== 'slot') return
    await runWithHandling(
      () =>
        authFetch(`/api/admin/schedules/${selectedEvent.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            capacity: Number(selectedEvent.capacity),
            priceBase: Number(selectedEvent.priceBase),
          }),
        }),
      'Слот обновлен',
    )
    setSelectedEvent(null)
  }

  const deleteSelectedSlot = async () => {
    if (!selectedEvent || selectedEvent.kind !== 'slot') return
    await runWithHandling(() => authFetch(`/api/admin/schedules/${selectedEvent.id}`, { method: 'DELETE' }), 'Слот удален')
    setSelectedEvent(null)
  }

  const toggleSelectedBlock = async () => {
    if (!selectedEvent || selectedEvent.kind !== 'block') return
    await runWithHandling(
      () =>
        authFetch(`/api/admin/date-blocks/${selectedEvent.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !selectedEvent.isActive }),
        }),
      'Блокировка обновлена',
    )
    setSelectedEvent(null)
  }

  const deleteSelectedBlock = async () => {
    if (!selectedEvent || selectedEvent.kind !== 'block') return
    await runWithHandling(() => authFetch(`/api/admin/date-blocks/${selectedEvent.id}`, { method: 'DELETE' }), 'Блокировка удалена')
    setSelectedEvent(null)
  }

  const onCalendarDatesSet = useCallback(async (info) => {
    const from = toDateKey(info.start)
    const to = toDateKey(new Date(info.end.getTime() - 24 * 60 * 60 * 1000))
    const previous = lastCalendarRangeRef.current
    if (previous.from === from && previous.to === to) return

    lastCalendarRangeRef.current = { from, to }
    setCalendarRange({ from, to })
    try {
      await loadCalendar(from, to)
    } catch (err) {
      setError(err.message)
    }
  }, [loadCalendar])

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  return (
    <main className="admin-page">
      <section className="admin-card">
        <PageHeader
          title="Управление днями"
          subtitle="Планирование слотов и блокировок через интерактивный календарь."
          actions={
            <>
              <Link to="/bookings">Брони</Link>
              <Link to="/day-management" className="active">Управление днями</Link>
              <Link to="/schedules">Слоты</Link>
              <Link to="/tour-types">Типы экскурсий</Link>
              <button type="button" className="btn" onClick={loadAll}>Обновить</button>
              <button type="button" className="btn" onClick={logout}>Выход</button>
            </>
          }
        />

        <KpiCards items={kpiItems} />

        <section className="panel-grid">
          <CardSection title="Создать слот">
            <div className="filters-row">
              <DatePickerField value={createForm.date} onChange={(value) => setCreateForm((v) => ({ ...v, date: value }))} />
              <TimePickerField value={createForm.startTime} onChange={(value) => setCreateForm((v) => ({ ...v, startTime: value }))} />
              <select value={createForm.tourTypeId} onChange={(e) => setCreateForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
                <option value="">Вид экскурсии</option>
                {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input type="number" min="1" max="10000" value={createForm.capacity} onChange={(e) => setCreateForm((v) => ({ ...v, capacity: e.target.value }))} />
              <input type="number" min="0" max="100000" value={createForm.priceBase} onChange={(e) => setCreateForm((v) => ({ ...v, priceBase: e.target.value }))} />
              <button className="btn btn-primary" type="button" onClick={createSchedule}>Создать</button>
            </div>
          </CardSection>

          <CardSection title="Удаление дня" subtitle="Удаляет все слоты даты и отменяет активные брони.">
            <div className="filters-row">
              <DatePickerField value={deleteDayForm.date} onChange={(value) => setDeleteDayForm((v) => ({ ...v, date: value }))} />
              <label className="inline-check">
                <input type="checkbox" checked={deleteDayForm.removeBlocks} onChange={(e) => setDeleteDayForm((v) => ({ ...v, removeBlocks: e.target.checked }))} />
                Удалять блокировки даты
              </label>
              <button className="btn btn-danger" type="button" onClick={deleteDay}>Удалить день</button>
            </div>
          </CardSection>

          <CardSection title="Массовое создание: диапазон" className="panel-wide">
            <div className="filters-row">
              <DatePickerField value={rangeForm.dateFrom} onChange={(value) => setRangeForm((v) => ({ ...v, dateFrom: value }))} />
              <DatePickerField value={rangeForm.dateTo} onChange={(value) => setRangeForm((v) => ({ ...v, dateTo: value }))} />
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
          </CardSection>

          <CardSection title="Массовое создание: копирование недели">
            <div className="filters-row">
              <DatePickerField value={copyForm.sourceWeekStart} onChange={(value) => setCopyForm((v) => ({ ...v, sourceWeekStart: value }))} />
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
                      includeTourTypeIds: e.target.checked ? [...v.includeTourTypeIds, type.id] : v.includeTourTypeIds.filter((x) => x !== type.id),
                    }))}
                  />
                  {type.name}
                </label>
              ))}
            </div>
          </CardSection>

          <CardSection title="Блокировки дат">
            <div className="filters-row">
              <DatePickerField value={blockForm.date} onChange={(value) => setBlockForm((v) => ({ ...v, date: value }))} />
              <select value={blockForm.tourTypeId} onChange={(e) => setBlockForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
                <option value="">Глобально</option>
                {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input type="text" value={blockForm.reason} onChange={(e) => setBlockForm((v) => ({ ...v, reason: e.target.value }))} placeholder="Причина" />
              <button className="btn btn-primary" type="button" onClick={createDateBlock}>Добавить блокировку</button>
            </div>
          </CardSection>

          <CardSection title="Календарь" className="panel-wide" subtitle="Клик по дню — подготовка создания. Клик по событию — быстрые действия.">
            <CalendarBoard
              events={calendarEvents}
              onDateClick={onCalendarDateClick}
              onEventClick={onCalendarEventClick}
              onDatesSet={onCalendarDatesSet}
              initialView="dayGridMonth"
            />
          </CardSection>
        </section>

        <InlineAlert type="success" message={operationResult} />
        <InlineAlert type="error" message={error} />
        {loading && <p>Загрузка...</p>}
      </section>

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm || (() => setConfirmState((v) => ({ ...v, open: false })))}
        onCancel={() => setConfirmState((v) => ({ ...v, open: false }))}
      />

      {selectedEvent?.kind === 'slot' && (
        <div className="modal-backdrop">
          <section className="modal-card modal-sm">
            <h3>Слот {selectedEvent.startTime}</h3>
            <p className="admin-sub">{selectedEvent.date} · {selectedEvent.tourTypeName}</p>
            <div className="filters-row">
              <input type="number" min="1" max="10000" value={selectedEvent.capacity} onChange={(e) => setSelectedEvent((v) => ({ ...v, capacity: e.target.value }))} />
              <input type="number" min="0" max="100000" value={selectedEvent.priceBase} onChange={(e) => setSelectedEvent((v) => ({ ...v, priceBase: e.target.value }))} />
            </div>
            <div className="filters-row">
              <button type="button" className="btn btn-primary" onClick={updateSelectedSlot}>Сохранить</button>
              <button type="button" className="btn btn-danger" onClick={deleteSelectedSlot}>Удалить слот</button>
              <button type="button" className="btn" onClick={() => setSelectedEvent(null)}>Закрыть</button>
            </div>
          </section>
        </div>
      )}

      {selectedEvent?.kind === 'block' && (
        <div className="modal-backdrop">
          <section className="modal-card modal-sm">
            <h3>Блокировка даты</h3>
            <p className="admin-sub">{selectedEvent.date} · {selectedEvent.tourTypeName}</p>
            <div className="filters-row">
              <button type="button" className="btn" onClick={toggleSelectedBlock}>
                {selectedEvent.isActive ? 'Отключить' : 'Включить'}
              </button>
              <button type="button" className="btn btn-danger" onClick={deleteSelectedBlock}>Удалить блокировку</button>
              <button type="button" className="btn" onClick={() => setSelectedEvent(null)}>Закрыть</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
