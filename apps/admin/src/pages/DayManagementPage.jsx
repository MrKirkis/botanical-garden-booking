import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authFetch, clearToken } from '../lib/auth'
import KpiCards from '../components/admin/KpiCards'
import CardSection from '../components/admin/CardSection'
import InlineAlert from '../components/admin/InlineAlert'
import ConfirmDialog from '../components/admin/ConfirmDialog'
import DatePickerField from '../components/admin/DatePickerField'
import TimePickerField from '../components/admin/TimePickerField'
import CalendarBoard from '../components/admin/CalendarBoard'
import AdminShell from '../components/admin/AdminShell'
import RowActionsMenu from '../components/admin/RowActionsMenu'
import useMediaQuery from '../lib/useMediaQuery'

const MAX_RANGE_DAYS = 31
const CAPACITY_LIMITS = { min: 1, max: 10000 }
const PRICE_LIMITS = { min: 0, max: 100000 }

const DEFAULT_CREATE = {
  date: '',
  startTime: '10:00',
  tourTypeId: '',
  capacity: 15,
  priceBase: 1200,
}

const DEFAULT_DELETE_DAY = {
  date: '',
  removeBlocks: true,
}

const DEFAULT_RANGE_ACTIONS = {
  dateFrom: '',
  dateTo: '',
  weekdays: [1, 2, 3, 4, 5],
  times: '10:00,12:00,14:00',
  tourTypeId: '',
  capacity: 15,
  priceBase: 1200,
  skipExisting: true,
  blockTourTypeId: '',
  blockReason: '',
  blockOperation: 'create',
  removeBlocks: true,
}

const BOOKING_STATUS_LABEL = {
  PENDING: 'Ожидает',
  CONFIRMED: 'Подтверждена',
  CANCELED: 'Отменена',
}

function toDateKey(value) {
  const d = new Date(value)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function eachDate(from, to) {
  if (!from || !to) return []
  const start = new Date(`${from}T00:00:00`)
  const end = new Date(`${to}T00:00:00`)
  const output = []
  while (start.getTime() <= end.getTime()) {
    output.push(toDateKey(start))
    start.setDate(start.getDate() + 1)
  }
  return output
}

function normalizeRange(from, to) {
  if (!from || !to) return { from: '', to: '' }
  return from <= to ? { from, to } : { from: to, to: from }
}

function getBlockScopeLabel(tourType) {
  return tourType ? tourType.name : 'Вся дата'
}

function formatDateLabel(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    weekday: 'short',
  })
}

function sanitizeIntegerInput(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const digitsOnly = String(value ?? '').replace(/[^\d]/g, '')
  if (!digitsOnly) return ''
  const normalized = String(Number.parseInt(digitsOnly, 10))
  if (!normalized) return ''
  const numeric = Number(normalized)
  if (!Number.isFinite(numeric)) return ''
  return String(Math.min(Math.max(numeric, min), max))
}

function parseIntegerField(value, { min = 0, max = Number.MAX_SAFE_INTEGER, label = 'Поле' } = {}) {
  if (value === '' || value === null || value === undefined) {
    return { ok: false, error: `${label} обязательно` }
  }

  const numeric = Number(value)
  if (!Number.isInteger(numeric) || numeric < min || numeric > max) {
    return { ok: false, error: `${label} должно быть от ${min} до ${max}` }
  }

  return { ok: true, value: numeric }
}

function sanitizeTimeInput(value) {
  const cleaned = String(value ?? '')
    .replace(/[^\d:, ]/g, '')
    .replace(/\s+/g, '')

  const parts = cleaned
    .split(',')
    .map((part) => part.slice(0, 5))

  return parts.join(',')
}

function isValidTimeValue(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? ''))
}

function parseTimeList(value) {
  const rawItems = String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  if (!rawItems.length) {
    return { ok: false, error: 'Укажите хотя бы одно время' }
  }

  const uniqueItems = []
  for (const item of rawItems) {
    if (!isValidTimeValue(item)) {
      return { ok: false, error: `Некорректное время: ${item}` }
    }
    if (!uniqueItems.includes(item)) uniqueItems.push(item)
  }

  return { ok: true, value: uniqueItems }
}

function sanitizeWeekdays(value) {
  const list = Array.isArray(value) ? value : []
  return [...new Set(list.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))].sort((a, b) => a - b)
}

function FieldControl({ label, children }) {
  return (
    <label className="admin-field-control">
      <span className="admin-sub">{label}</span>
      {children}
    </label>
  )
}

export default function DayManagementPage() {
  const navigate = useNavigate()
  const lastCalendarRangeRef = useRef({ from: '', to: '' })
  const isMobileLayout = useMediaQuery('(max-width: 640px)')

  const [tourTypes, setTourTypes] = useState([])
  const [calendarSlots, setCalendarSlots] = useState([])
  const [calendarBlocks, setCalendarBlocks] = useState([])
  const [calendarRange, setCalendarRange] = useState({ from: '', to: '' })

  const [selectionMode, setSelectionMode] = useState('single')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedRange, setSelectedRange] = useState({ from: '', to: '' })
  const [rangeSelectionStart, setRangeSelectionStart] = useState('')

  const [createForm, setCreateForm] = useState(DEFAULT_CREATE)
  const [deleteDayForm, setDeleteDayForm] = useState(DEFAULT_DELETE_DAY)
  const [rangeActionForm, setRangeActionForm] = useState(DEFAULT_RANGE_ACTIONS)
  const [slotDrafts, setSlotDrafts] = useState({})
  const [selectedSlotInfo, setSelectedSlotInfo] = useState(null)
  const [slotBookings, setSlotBookings] = useState([])
  const [loadingSlotBookings, setLoadingSlotBookings] = useState(false)

  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    message: '',
    helper: '',
    onConfirm: null,
    danger: false,
    confirmLabel: 'Подтвердить',
  })
  const [operationResult, setOperationResult] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const selectedDates = useMemo(() => {
    if (selectionMode === 'single') return selectedDate ? [selectedDate] : []
    return eachDate(selectedRange.from, selectedRange.to)
  }, [selectionMode, selectedDate, selectedRange.from, selectedRange.to])
  const hasSelected = selectedDates.length > 0

  const selectedDatesSet = useMemo(() => new Set(selectedDates), [selectedDates])

  const selectedSummary = useMemo(() => {
    if (selectionMode === 'single') {
      return selectedDate
        ? `Выбран день: ${formatDateLabel(selectedDate)}`
        : isMobileLayout
          ? 'Выберите дату в следующем шаге'
          : 'Выберите день в календаре'
    }
    if (rangeSelectionStart && (!selectedRange.from || !selectedRange.to)) {
      if (isMobileLayout) return 'Выберите даты диапазона в следующем шаге'
      return `Начало диапазона: ${formatDateLabel(rangeSelectionStart)}. Выберите конечную дату.`
    }
    if (!selectedRange.from || !selectedRange.to) {
      return isMobileLayout ? 'Выберите даты диапазона в следующем шаге' : 'Выберите первую дату диапазона в календаре'
    }
    return `${formatDateLabel(selectedRange.from)} - ${formatDateLabel(selectedRange.to)}`
  }, [isMobileLayout, selectionMode, selectedDate, selectedRange.from, selectedRange.to, rangeSelectionStart])

  useEffect(() => {
    setSelectedSlotInfo(null)
    setSlotBookings([])
  }, [selectionMode, selectedDate, selectedRange.from, selectedRange.to])

  const dayColumnsData = useMemo(() => {
    const map = {}
    for (const day of selectedDates) {
      map[day] = { slots: [], blocks: [] }
    }

    for (const slot of calendarSlots) {
      const key = toDateKey(slot.date)
      if (!selectedDatesSet.has(key)) continue
      map[key].slots.push(slot)
    }
    for (const block of calendarBlocks) {
      const key = toDateKey(block.date)
      if (!selectedDatesSet.has(key)) continue
      map[key].blocks.push(block)
    }

    for (const day of selectedDates) {
      map[day].slots.sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)))
    }

    return map
  }, [calendarSlots, calendarBlocks, selectedDates, selectedDatesSet])

  const resultSummary = useMemo(() => {
    const slotCount = selectedDates.reduce((sum, day) => sum + (dayColumnsData[day]?.slots?.length || 0), 0)
    const blockCount = selectedDates.reduce((sum, day) => sum + (dayColumnsData[day]?.blocks?.length || 0), 0)
    return { slotCount, blockCount }
  }, [dayColumnsData, selectedDates])

  const isRangeSelectionPending = selectionMode === 'range' && (!selectedRange.from || !selectedRange.to)
  const shouldDisableRangeActions = !isMobileLayout && isRangeSelectionPending

  const kpiItems = useMemo(() => {
    const slots = calendarSlots.length
    const booked = calendarSlots.reduce((sum, slot) => sum + Number(slot.bookedCount || 0), 0)
    const capacity = calendarSlots.reduce((sum, slot) => sum + Number(slot.capacity || 0), 0)
    return [
      { label: 'Экскурсии в видимом периоде', value: slots },
      // { label: 'Активные блокировки', value: blocks },
      { label: 'Занятые места', value: booked },
      { label: 'Свободные места', value: Math.max(capacity - booked, 0) },
    ]
  }, [calendarSlots])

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

  const refreshCalendarRange = useCallback(async () => {
    if (!calendarRange.from || !calendarRange.to) return
    await loadCalendar(calendarRange.from, calendarRange.to)
  }, [calendarRange.from, calendarRange.to, loadCalendar])

  const loadInitial = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await loadTours()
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
  }, [loadTours, navigate])

  useEffect(() => {
    authFetch('/api/admin/me')
      .then(loadInitial)
      .catch(() => {
        clearToken()
        navigate('/login')
      })
  }, [loadInitial, navigate])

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

  const calendarEvents = useMemo(() => {
    const slotEvents = calendarSlots.map((slot) => ({
      id: `slot:${slot.id}`,
      title: `${slot.startTime} · ${slot.tourType.name}`,
      start: `${toDateKey(slot.date)}T${slot.startTime}`,
      allDay: false,
      className: 'fc-event-slot',
    }))

    const blockEvents = calendarBlocks.map((block) => ({
      id: `block:${block.id}`,
      title: `Блокировка${block.tourType ? ` · ${block.tourType.name}` : ''}`,
      start: toDateKey(block.date),
      allDay: true,
      display: 'background',
      className: 'fc-event-block',
    }))

    return [...slotEvents, ...blockEvents]
  }, [calendarSlots, calendarBlocks])

  const setSingleMode = useCallback((date) => {
    setSelectionMode('single')
    setSelectedDate(date)
    setSelectedRange({ from: '', to: '' })
    setRangeSelectionStart('')
    setCreateForm((prev) => ({ ...prev, date }))
    // Временно отключено: single-day блокировка
    // setSingleBlockForm((prev) => ({ ...prev, date }))
    setDeleteDayForm((prev) => ({ ...prev, date }))
  }, [])

  const setRangeMode = useCallback((from, to) => {
    const normalized = normalizeRange(from, to)
    const days = eachDate(normalized.from, normalized.to)
    if (days.length > MAX_RANGE_DAYS) {
      setError(`Максимальный диапазон: ${MAX_RANGE_DAYS} день(дней)`)
      return false
    }

    setSelectionMode('range')
    setSelectedDate('')
    setRangeSelectionStart('')
    setSelectedRange(normalized)
    setRangeActionForm((prev) => ({
      ...prev,
      dateFrom: normalized.from,
      dateTo: normalized.to,
    }))
    return true
  }, [])

  const startRangeSelection = useCallback((date = '') => {
    setSelectionMode('range')
    setSelectedDate('')
    setSelectedRange({ from: '', to: '' })
    setRangeSelectionStart(date)
    setRangeActionForm((prev) => ({
      ...prev,
      dateFrom: date,
      dateTo: '',
    }))
  }, [])

  const setSingleDateFromActions = useCallback((date) => {
    setSelectedDate(date)
    setCreateForm((prev) => ({ ...prev, date }))
    setDeleteDayForm((prev) => ({ ...prev, date }))
  }, [])

  const setRangeDatesFromActions = useCallback((field, value) => {
    const draft = { ...rangeActionForm, [field]: value }
    const nextFrom = draft.dateFrom
    const nextTo = draft.dateTo

    if (!nextFrom || !nextTo) {
      setRangeActionForm(draft)
      setSelectedRange({ from: nextFrom, to: nextTo })
      setRangeSelectionStart('')
      return
    }

    const normalized = normalizeRange(nextFrom, nextTo)
    setRangeActionForm({
      ...draft,
      dateFrom: normalized.from,
      dateTo: normalized.to,
    })
    setSelectedRange(normalized)
    setRangeSelectionStart('')
  }, [rangeActionForm])

  const handleCalendarDateSelection = useCallback((date, calendarApi) => {
    calendarApi?.unselect?.()
    if (selectionMode === 'range') {
      if (!rangeSelectionStart) {
        startRangeSelection(date)
        return
      }
      setRangeMode(rangeSelectionStart, date)
      return
    }
    setSingleMode(date)
  }, [rangeSelectionStart, selectionMode, setRangeMode, setSingleMode, startRangeSelection])

  const onCalendarDateClick = useCallback((info) => {
    const date = toDateKey(info.date)
    handleCalendarDateSelection(date, info.view.calendar)
  }, [handleCalendarDateSelection])

  const onCalendarRangeSelect = useCallback((info) => {
    const from = toDateKey(info.start)
    const to = toDateKey(new Date(info.end.getTime() - 24 * 60 * 60 * 1000))
    info.view.calendar.unselect()
    if (from === to) return
    const ok = setRangeMode(from, to)
    if (!ok) return
  }, [setRangeMode])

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

  useEffect(() => {
    if (!isMobileLayout) return

    const from = selectionMode === 'single' ? selectedDate : selectedRange.from
    const to = selectionMode === 'single' ? selectedDate : selectedRange.to

    if (!from || !to) {
      setCalendarRange({ from: '', to: '' })
      setCalendarSlots([])
      setCalendarBlocks([])
      lastCalendarRangeRef.current = { from: '', to: '' }
      return
    }

    const previous = lastCalendarRangeRef.current
    if (previous.from === from && previous.to === to) return

    lastCalendarRangeRef.current = { from, to }
    setCalendarRange({ from, to })
    loadCalendar(from, to).catch((err) => {
      setError(err.message)
    })
  }, [isMobileLayout, loadCalendar, selectedDate, selectedRange.from, selectedRange.to, selectionMode])

  const createSingleSlot = async () => {
    if (!createForm.date || !createForm.tourTypeId) {
      setError('Заполните дату и тип экскурсии')
      return
    }
    if (!isValidTimeValue(createForm.startTime)) {
      setError('Укажите корректное время в формате ЧЧ:ММ')
      return
    }
    const capacityResult = parseIntegerField(createForm.capacity, { ...CAPACITY_LIMITS, label: 'Вместимость' })
    if (!capacityResult.ok) {
      setError(capacityResult.error)
      return
    }
    const priceResult = parseIntegerField(createForm.priceBase, { ...PRICE_LIMITS, label: 'Цена' })
    if (!priceResult.ok) {
      setError(priceResult.error)
      return
    }

    await runWithHandling(async () => {
      await authFetch('/api/admin/schedules', {
        method: 'POST',
        body: JSON.stringify({
          date: createForm.date,
          startTime: createForm.startTime,
          tourTypeId: Number(createForm.tourTypeId),
          capacity: capacityResult.value,
          priceBase: priceResult.value,
        }),
      })
    }, 'Успешно создано: экскурсия добавлена')
  }

  // Временно отключено: single-day блокировка
  // const createSingleBlock = async () => {
  //   if (!singleBlockForm.date) {
  //     setError('Выберите дату блокировки')
  //     return
  //   }
  //   const reason = sanitizeTextInput(singleBlockForm.reason)
  //   await runWithHandling(async () => {
  //     await authFetch('/api/admin/date-blocks', {
  //       method: 'POST',
  //       body: JSON.stringify({
  //         date: singleBlockForm.date,
  //         tourTypeId: singleBlockForm.tourTypeId ? Number(singleBlockForm.tourTypeId) : undefined,
  //         reason: reason || undefined,
  //       }),
  //     })
  //     setSingleBlockForm((prev) => ({ ...prev, reason: '' }))
  //   }, 'Блокировка добавлена')
  // }

  // Временно отключено: single-day разблокировка
  // const unblockSingleDay = async () => {
  //   const day = singleBlockForm.date || selectedDate
  //   if (!day) {
  //     setError('Выберите дату для разблокировки')
  //     return
  //   }

  //   const result = await runWithHandling(async () =>
  //     authFetch('/api/admin/date-blocks/bulk-range', {
  //       method: 'POST',
  //       body: JSON.stringify({
  //         from: day,
  //         to: day,
  //         operation: 'deactivate',
  //         tourTypeId: singleBlockForm.tourTypeId ? Number(singleBlockForm.tourTypeId) : undefined,
  //       }),
  //     }),
  //   )
  //   setOperationResult(`Разблокировано: ${result.affectedCount}`)
  // }

  const askDeleteDay = () => {
    if (!deleteDayForm.date) {
      setError('Выберите дату для удаления')
      return
    }
    setConfirmState({
      open: true,
      title: 'Удалить день',
      message: 'Будут удалены все экскурсии за дату. Активные заявки перейдут в отмененные.',
      helper: 'Используйте это действие только когда день нужно полностью очистить из расписания.',
      confirmLabel: 'Удалить день',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        const params = new URLSearchParams({
          date: deleteDayForm.date,
          removeBlocks: String(deleteDayForm.removeBlocks),
        })
        const result = await runWithHandling(() => authFetch(`/api/admin/schedules/by-date?${params.toString()}`, { method: 'DELETE' }))
        setOperationResult(`Удалено экскурсий: ${result.deletedSchedulesCount}, отменено заявок: ${result.canceledBookingsCount}, удалено блокировок: ${result.deletedDateBlocksCount}`)
      },
    })
  }

  const runRangeCreateSlots = async () => {
    const normalized = normalizeRange(rangeActionForm.dateFrom, rangeActionForm.dateTo)
    const days = eachDate(normalized.from, normalized.to)
    if (!days.length) {
      setError('Выберите диапазон дат')
      return
    }
    if (days.length > MAX_RANGE_DAYS) {
      setError(`Максимальный диапазон: ${MAX_RANGE_DAYS} день(дней)`)
      return
    }
    if (!rangeActionForm.tourTypeId) {
      setError('Выберите тип экскурсии')
      return
    }
    const weekdays = sanitizeWeekdays(rangeActionForm.weekdays)
    if (!weekdays.length) {
      setError('Выберите хотя бы один день недели')
      return
    }
    const timesResult = parseTimeList(rangeActionForm.times)
    if (!timesResult.ok) {
      setError(timesResult.error)
      return
    }
    const capacityResult = parseIntegerField(rangeActionForm.capacity, { ...CAPACITY_LIMITS, label: 'Вместимость' })
    if (!capacityResult.ok) {
      setError(capacityResult.error)
      return
    }
    const priceResult = parseIntegerField(rangeActionForm.priceBase, { ...PRICE_LIMITS, label: 'Цена' })
    if (!priceResult.ok) {
      setError(priceResult.error)
      return
    }

    const result = await runWithHandling(async () =>
      authFetch('/api/admin/schedules/bulk/range', {
        method: 'POST',
        body: JSON.stringify({
          dateFrom: normalized.from,
          dateTo: normalized.to,
          weekdays,
          times: timesResult.value,
          tourTypeId: Number(rangeActionForm.tourTypeId),
          capacity: capacityResult.value,
          priceBase: priceResult.value,
          skipExisting: Boolean(rangeActionForm.skipExisting),
        }),
      }),
    )
    setOperationResult(`Успешно создано: ${result.createdCount}, пропущено существующих: ${result.skippedExisting}`)
  }

  // Временно отключено: массовое блокирование диапазона
  // const runRangeBlocksOperation = async (operation = rangeActionForm.blockOperation) => {
  //   const normalized = normalizeRange(rangeActionForm.dateFrom, rangeActionForm.dateTo)
  //   const days = eachDate(normalized.from, normalized.to)
  //   if (!days.length) {
  //     setError('Выберите диапазон дат')
  //     return
  //   }
  //   if (days.length > MAX_RANGE_DAYS) {
  //     setError(`Максимальный диапазон: ${MAX_RANGE_DAYS} день(дней)`)
  //     return
  //   }
  //   const reason = sanitizeTextInput(rangeActionForm.blockReason)

  //   const result = await runWithHandling(async () =>
  //     authFetch('/api/admin/date-blocks/bulk-range', {
  //       method: 'POST',
  //       body: JSON.stringify({
  //         from: normalized.from,
  //         to: normalized.to,
  //         tourTypeId: rangeActionForm.blockTourTypeId ? Number(rangeActionForm.blockTourTypeId) : undefined,
  //         reason: reason || undefined,
  //         operation,
  //       }),
  //     }),
  //   )
  //   setOperationResult(
  //     operation === 'create'
  //       ? `Заблокировано дней: ${result.affectedCount} из ${result.daysCount}`
  //       : `Разблокировано дней: ${result.affectedCount} из ${result.daysCount}`,
  //   )
  // }

  const askDeleteRange = () => {
    const normalized = normalizeRange(rangeActionForm.dateFrom, rangeActionForm.dateTo)
    const days = eachDate(normalized.from, normalized.to)
    if (!days.length) {
      setError('Выберите диапазон дат')
      return
    }
    if (days.length > MAX_RANGE_DAYS) {
      setError(`Максимальный диапазон: ${MAX_RANGE_DAYS} день(дней)`)
      return
    }

    setConfirmState({
      open: true,
      title: 'Удалить диапазон',
      message: `Будут удалены данные за ${days.length} дн. Активные заявки перейдут в отмененные.`,
      helper: 'Это массовое действие. Перед подтверждением проверьте диапазон и параметр удаления блокировок.',
      confirmLabel: 'Удалить диапазон',
      danger: true,
      onConfirm: async () => {
        setConfirmState((v) => ({ ...v, open: false }))
        const params = new URLSearchParams({
          from: normalized.from,
          to: normalized.to,
          removeBlocks: String(rangeActionForm.removeBlocks),
        })
        const result = await runWithHandling(() => authFetch(`/api/admin/schedules/by-range?${params.toString()}`, { method: 'DELETE' }))
        setOperationResult(`Дней: ${result.daysCount}, удалено экскурсий: ${result.deletedSchedulesCount}, отменено заявок: ${result.canceledBookingsCount}, удалено блокировок: ${result.deletedDateBlocksCount}`)
      },
    })
  }

  const updateSlotDraft = (slotId, field, value) => {
    setSlotDrafts((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] || {}),
        [field]:
          field === 'capacity'
            ? sanitizeIntegerInput(value, CAPACITY_LIMITS)
            : field === 'priceBase'
              ? sanitizeIntegerInput(value, PRICE_LIMITS)
              : value,
      },
    }))
  }

  const saveSlotFromColumn = async (slot) => {
    const draft = slotDrafts[slot.id] || {}
    const capacityResult = parseIntegerField(draft.capacity ?? slot.capacity, { ...CAPACITY_LIMITS, label: 'Вместимость' })
    if (!capacityResult.ok) {
      setError(capacityResult.error)
      return
    }
    const priceResult = parseIntegerField(draft.priceBase ?? slot.priceBase, { ...PRICE_LIMITS, label: 'Цена' })
    if (!priceResult.ok) {
      setError(priceResult.error)
      return
    }

    await runWithHandling(
      () =>
        authFetch(`/api/admin/schedules/${slot.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ capacity: capacityResult.value, priceBase: priceResult.value }),
        }),
      'Экскурсия обновлена',
    )
  }

  const removeSlotFromColumn = async (slotId) => {
    await runWithHandling(() => authFetch(`/api/admin/schedules/${slotId}`, { method: 'DELETE' }), 'Экскурсия удалена')
    if (selectedSlotInfo?.id === slotId) {
      setSelectedSlotInfo(null)
      setSlotBookings([])
    }
  }

  const setBlockActiveState = async (blockId, isActive, successMessage) => {
    await runWithHandling(
      () =>
        authFetch(`/api/admin/date-blocks/${blockId}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive }),
        }),
      successMessage,
    )
  }

  const logout = () => {
    clearToken()
    navigate('/login')
  }

  const loadSlotBookings = async (slot) => {
    setSelectedSlotInfo(slot)
    setLoadingSlotBookings(true)
    try {
      const params = new URLSearchParams({ scheduleId: slot.id })
      const data = await authFetch(`/api/admin/bookings?${params.toString()}`)
      setSlotBookings(data.items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingSlotBookings(false)
    }
  }

  const closeSlotBookings = () => {
    setSelectedSlotInfo(null)
    setSlotBookings([])
    setLoadingSlotBookings(false)
  }

  const renderPeriodSelectionContent = () => (
    <>
      <div className="mode-switch" role="tablist" aria-label="Режим работы с календарем">
        <button
          type="button"
          className={`btn ${selectionMode === 'single' ? 'btn-primary' : ''}`}
          onClick={() => setSingleMode(selectedDate || selectedRange.from || toDateKey(new Date()))}
        >
          Один день
        </button>
        <button
          type="button"
          className={`btn ${selectionMode === 'range' ? 'btn-primary' : ''}`}
          onClick={() => startRangeSelection(selectedRange.from || selectedDate || '')}
        >
          Диапазон дней
        </button>
      </div>
      <p className="admin-sub">
        {isMobileLayout
          ? (selectionMode === 'single'
            ? 'Дата выбирается в следующем шаге.'
            : 'Диапазон дат выбирается в следующем шаге.')
          : selectedSummary}
      </p>
      {!isMobileLayout ? (
        <div className="calendar-sticky">
          <CalendarBoard
            events={calendarEvents}
            onDateClick={onCalendarDateClick}
            onDayAreaClick={(date) => handleCalendarDateSelection(toDateKey(date))}
            onRangeSelect={onCalendarRangeSelect}
            onDatesSet={onCalendarDatesSet}
            selectedDate={selectedDate}
            selectedRange={selectedRange}
            selectionAnchor={selectionMode === 'range' ? rangeSelectionStart : ''}
            initialView="dayGridMonth"
          />
        </div>
      ) : null}
    </>
  )

  const renderSingleCreateAction = () => (
    <div className="day-actions-group day-actions-group--create">
      <h4>Создать экскурсию</h4>
      <p className="admin-sub">Добавьте новую экскурсию на выбранную дату с нужной вместимостью и ценой.</p>
      <div className="filters-row">
        <FieldControl label="Дата экскурсии">
          <DatePickerField
            value={createForm.date}
            onChange={(value) => {
              if (isMobileLayout) {
                setSingleDateFromActions(value)
                return
              }
              setCreateForm((prev) => ({ ...prev, date: value }))
            }}
          />
        </FieldControl>
        <FieldControl label="Время начала">
          <TimePickerField value={createForm.startTime} onChange={(value) => setCreateForm((v) => ({ ...v, startTime: value }))} />
        </FieldControl>
        <FieldControl label="Тип экскурсии">
          <select value={createForm.tourTypeId} onChange={(e) => setCreateForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
            <option value="">Тип экскурсии</option>
            {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FieldControl>
        <FieldControl label="Количество мест">
          <input type="number" min="1" max="10000" inputMode="numeric" step="1" value={createForm.capacity} onChange={(e) => setCreateForm((v) => ({ ...v, capacity: sanitizeIntegerInput(e.target.value, CAPACITY_LIMITS) }))} placeholder="Мест" />
        </FieldControl>
        <FieldControl label="Базовая цена">
          <input type="number" min="0" max="100000" inputMode="numeric" step="1" value={createForm.priceBase} onChange={(e) => setCreateForm((v) => ({ ...v, priceBase: sanitizeIntegerInput(e.target.value, PRICE_LIMITS) }))} placeholder="Цена" />
        </FieldControl>
        <div className="day-actions-inline-action">
          <button className="btn btn-primary" type="button" onClick={createSingleSlot}>Добавить</button>
        </div>
      </div>
    </div>
  )

  // Временно отключено: UI single-day блокировки
  // const renderSingleBlockAction = () => (
  //   <div className="day-actions-group day-actions-group--block">
  //     <h4>Блокировка дня</h4>
  //     <p className="admin-sub">Блокировка закрывает возможность пользователям записаться на дату полностью или только для выбранного типа экскурсии.</p>
  //     <p className="admin-sub">Данные при этом не удаляются.</p>
  //     <div className="filters-row">
  //       <FieldControl label="Дата блокировки">
  //         <DatePickerField value={singleBlockForm.date} onChange={setSingleBlockDate} />
  //       </FieldControl>
  //       <FieldControl label="Тип экскурсии">
  //         <select value={singleBlockForm.tourTypeId} onChange={(e) => setSingleBlockForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
  //           <option value="">Глобально</option>
  //           {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  //         </select>
  //       </FieldControl>
  //       <FieldControl label="Причина блокировки">
  //         <input type="text" maxLength={REASON_MAX_LENGTH} value={singleBlockForm.reason} onChange={(e) => setSingleBlockForm((v) => ({ ...v, reason: sanitizeTextInput(e.target.value) }))} placeholder="Причина" />
  //       </FieldControl>
  //       <button className="btn btn-warning" type="button" onClick={createSingleBlock}>Заблокировать</button>
  //       <button className="btn btn-success" type="button" onClick={unblockSingleDay}>Разблокировать</button>
  //     </div>
  //   </div>
  // )

  const renderSingleDeleteAction = () => (
    <div className="day-actions-group day-actions-group--delete">
      <h4>Удаление дня</h4>
      <p className="admin-sub">Удаляет все экскурсии за дату. Активные заявки будут отменены.</p>
      <div className="filters-row">
        <FieldControl label="Дата удаления">
          <DatePickerField
            value={deleteDayForm.date}
            onChange={(value) => {
              if (isMobileLayout) {
                setSingleDateFromActions(value)
                return
              }
              setDeleteDayForm((prev) => ({ ...prev, date: value }))
            }}
          />
        </FieldControl>
        {/* <label className="inline-check">
          <input type="checkbox" checked={deleteDayForm.removeBlocks} onChange={(e) => setDeleteDayForm((v) => ({ ...v, removeBlocks: e.target.checked }))} />
          Удалять блокировки
        </label> */}
        <div className="day-actions-inline-action">
          <button className="btn btn-danger" type="button" onClick={askDeleteDay}>Удалить день</button>
        </div>
      </div>
    </div>
  )

  const renderRangeCreateAction = () => (
    <div className="day-actions-group day-actions-group--create">
      <h4>Массовое создание экскурсий</h4>
      <p className="admin-sub">Создает экскурсии в выбранном диапазоне по дням недели и списку времени.</p>
      <div className="filters-row">
        <FieldControl label="Дата начала">
          <DatePickerField
            value={rangeActionForm.dateFrom}
            onChange={(value) => {
              if (isMobileLayout) {
                setRangeDatesFromActions('dateFrom', value)
                return
              }
              setRangeActionForm((prev) => ({ ...prev, dateFrom: value }))
            }}
          />
        </FieldControl>
        <FieldControl label="Дата конца">
          <DatePickerField
            value={rangeActionForm.dateTo}
            onChange={(value) => {
              if (isMobileLayout) {
                setRangeDatesFromActions('dateTo', value)
                return
              }
              setRangeActionForm((prev) => ({ ...prev, dateTo: value }))
            }}
          />
        </FieldControl>
        <FieldControl label="Тип экскурсии">
          <select value={rangeActionForm.tourTypeId} onChange={(e) => setRangeActionForm((v) => ({ ...v, tourTypeId: e.target.value }))}>
            <option value="">Тип экскурсии</option>
            {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FieldControl>
        <FieldControl label="Время старта через запятую">
          <input type="text" inputMode="text" value={rangeActionForm.times} onChange={(e) => setRangeActionForm((v) => ({ ...v, times: sanitizeTimeInput(e.target.value) }))} placeholder="10:00,12:00,14:00" />
        </FieldControl>
        <FieldControl label="Количество мест">
          <input type="number" min="1" max="10000" inputMode="numeric" step="1" value={rangeActionForm.capacity} onChange={(e) => setRangeActionForm((v) => ({ ...v, capacity: sanitizeIntegerInput(e.target.value, CAPACITY_LIMITS) }))} placeholder="Мест" />
        </FieldControl>
        <FieldControl label="Базовая цена">
          <input type="number" min="0" max="100000" inputMode="numeric" step="1" value={rangeActionForm.priceBase} onChange={(e) => setRangeActionForm((v) => ({ ...v, priceBase: sanitizeIntegerInput(e.target.value, PRICE_LIMITS) }))} placeholder="Цена" />
        </FieldControl>
        <label className="inline-check">
          <input type="checkbox" checked={rangeActionForm.skipExisting} onChange={(e) => setRangeActionForm((v) => ({ ...v, skipExisting: e.target.checked }))} />
          Пропускать существующие
        </label>
        <div className="day-actions-inline-action">
          <button className="btn btn-primary" type="button" onClick={runRangeCreateSlots}>Создать в диапазоне</button>
        </div>
      </div>
      <div className="weekday-row">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => (
          <label key={day} className="inline-check">
            <input
              type="checkbox"
              checked={rangeActionForm.weekdays.includes(day)}
              onChange={(e) =>
                setRangeActionForm((v) => ({
                  ...v,
                  weekdays: sanitizeWeekdays(
                    e.target.checked
                      ? [...v.weekdays, day].sort((a, b) => a - b)
                      : v.weekdays.filter((x) => x !== day),
                  ),
                }))
              }
            />
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][day - 1]}
          </label>
        ))}
      </div>
    </div>
  )

  // Временно отключено: UI массового блокирования диапазона
  // const renderRangeBlockAction = () => (
  //   <div className="day-actions-group day-actions-group--block">
  //     <h4>Массовое блокирование</h4>
  //     <p className="admin-sub">Заблокируйте или разблокируйте выбранный диапазон. Данные экскурсий и заявок при этом не удаляются.</p>
  //     <div className="filters-row">
  //       <FieldControl label="Дата начала">
  //         <DatePickerField value={rangeActionForm.dateFrom} onChange={setRangeDateFrom} />
  //       </FieldControl>
  //       <FieldControl label="Дата конца">
  //         <DatePickerField value={rangeActionForm.dateTo} onChange={setRangeDateTo} />
  //       </FieldControl>
  //       <FieldControl label="Тип экскурсии">
  //         <select value={rangeActionForm.blockTourTypeId} onChange={(e) => setRangeActionForm((v) => ({ ...v, blockTourTypeId: e.target.value }))}>
  //           <option value="">Глобально</option>
  //           {tourTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  //         </select>
  //       </FieldControl>
  //       <FieldControl label="Причина блокировки">
  //         <input type="text" maxLength={REASON_MAX_LENGTH} value={rangeActionForm.blockReason} onChange={(e) => setRangeActionForm((v) => ({ ...v, blockReason: sanitizeTextInput(e.target.value) }))} placeholder="Причина блокировки" />
  //       </FieldControl>
  //       <button className="btn btn-warning" type="button" onClick={() => runRangeBlocksOperation('create')}>Заблокировать</button>
  //       <button className="btn btn-success" type="button" onClick={() => runRangeBlocksOperation('deactivate')}>Разблокировать</button>
  //     </div>
  //   </div>
  // )

  const renderRangeDeleteAction = () => (
    <div className="day-actions-group day-actions-group--delete">
      <h4>Удаление диапазона</h4>
      <p className="admin-sub">Удаляет экскурсии за выбранный период. Активные заявки будут отменены.</p>
      <div className="filters-row">
        {/* <label className="inline-check">
          <input type="checkbox" checked={rangeActionForm.removeBlocks} onChange={(e) => setRangeActionForm((v) => ({ ...v, removeBlocks: e.target.checked }))} />
          Удалять блокировки
        </label> */}
        <button className="btn btn-danger" type="button" onClick={askDeleteRange}>Удалить диапазон</button>
      </div>
    </div>
  )

  const renderResultsContent = () => (
    <>
      {!hasSelected && (
        <p className="admin-sub">
          {isMobileLayout ? 'Выберите день или диапазон в шаге 2.' : 'Выберите день или диапазон в календаре.'}
        </p>
      )}

      {hasSelected && selectionMode === 'single' && (
        <>
          <div className="table-wrap table-wrap--responsive">
            <table className="table table--stack-mobile">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Тип</th>
                  <th>Занято мест</th>
                  <th>Вместимость</th>
                  <th>Свободно</th>
                  <th>Цена</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {(dayColumnsData[selectedDate]?.slots || []).map((slot) => {
                  const draft = slotDrafts[slot.id] || {}
                  const capacity = Number(draft.capacity ?? slot.capacity)
                  return (
                    <tr key={slot.id}>
                      <td data-label="Время">{slot.startTime}</td>
                      <td data-label="Тип">{slot.tourType.name}</td>
                      <td data-label="Занято мест">{slot.bookedCount}</td>
                      <td data-label="Вместимость">
                        <FieldControl label="">
                          <input type="number" min="1" max="10000" inputMode="numeric" step="1" value={draft.capacity ?? slot.capacity} onChange={(e) => updateSlotDraft(slot.id, 'capacity', e.target.value)} />
                        </FieldControl>
                      </td>
                      <td data-label="Свободно">{Math.max(capacity - Number(slot.bookedCount || 0), 0)}</td>
                      <td data-label="Цена">
                        <FieldControl label="">
                          <input type="number" min="0" max="100000" inputMode="numeric" step="1" value={draft.priceBase ?? Number(slot.priceBase)} onChange={(e) => updateSlotDraft(slot.id, 'priceBase', e.target.value)} />
                        </FieldControl>
                      </td>
                      <td data-label="Действия" className="table-cell-actions">
                        <div className="actions-row">
                          <button className="btn btn-primary" type="button" onClick={() => saveSlotFromColumn(slot)}>Сохранить</button>
                          <RowActionsMenu
                            label="Действия"
                            actions={[
                              { key: 'bookings', label: 'Показать заявки', onClick: () => loadSlotBookings(slot) },
                              { key: 'remove', label: 'Удалить экскурсию', danger: true, onClick: () => removeSlotFromColumn(slot.id) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!dayColumnsData[selectedDate]?.slots?.length && <p className="admin-sub">Нет экскурсий на выбранный день.</p>}
          </div>

          <div className="day-actions-group">
            {/* <h4>Блокировки дня</h4>
            {!dayColumnsData[selectedDate]?.blocks?.length && <p className="admin-sub">Нет блокировок на выбранный день.</p>} */}
            {(dayColumnsData[selectedDate]?.blocks || []).map((block) => (
              <div key={block.id} className="range-slot-card">
                <p>{getBlockScopeLabel(block.tourType)}</p>
                {block.reason && <p className="admin-sub">{block.reason}</p>}
                <div className="filters-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setBlockActiveState(block.id, false, 'Дата разблокирована')}
                  >
                    Разблокировать
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {hasSelected && selectionMode === 'range' && (
        <section className="range-results-shell">
          <div className="range-results-summary">
            <span>Дней в работе: {selectedDates.length}</span>
            <span>Экскурсий: {resultSummary.slotCount}</span>
            <span>Блокировок: {resultSummary.blockCount}</span>
          </div>
          <section className="range-columns-board">
            {selectedDates.map((day) => {
              const data = dayColumnsData[day] || { slots: [], blocks: [] }
              return (
                <article key={day} className="range-day-column">
                  <h4>{formatDateLabel(day)}</h4>

                  <div className="range-day-section">
                    <strong>Экскурсии</strong>
                    {!data.slots.length && <p className="admin-sub">Нет экскурсий</p>}
                    {data.slots.map((slot) => {
                      const draft = slotDrafts[slot.id] || {}
                      return (
                        <div key={slot.id} className="range-slot-card">
                          <p>{slot.startTime} · {slot.tourType.name}</p>
                          <div className="filters-row">
                            <FieldControl label="Вместимость">
                              <input type="number" min="1" max="10000" inputMode="numeric" step="1" value={draft.capacity ?? slot.capacity} onChange={(e) => updateSlotDraft(slot.id, 'capacity', e.target.value)} />
                            </FieldControl>
                            <FieldControl label="Цена">
                              <input type="number" min="0" max="100000" inputMode="numeric" step="1" value={draft.priceBase ?? Number(slot.priceBase)} onChange={(e) => updateSlotDraft(slot.id, 'priceBase', e.target.value)} />
                            </FieldControl>
                          </div>
                          <div className="filters-row">
                            <button className="btn btn-primary" type="button" onClick={() => saveSlotFromColumn(slot)}>Сохранить</button>
                            <RowActionsMenu
                              label="Действия"
                              actions={[
                                { key: 'remove', label: 'Удалить экскурсию', danger: true, onClick: () => removeSlotFromColumn(slot.id) },
                              ]}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="range-day-section">
                    <strong>Блокировки</strong>
                    {!data.blocks.length && <p className="admin-sub">Нет блокировок</p>}
                    {data.blocks.map((block) => (
                      <div key={block.id} className="range-slot-card">
                        <p>{getBlockScopeLabel(block.tourType)}</p>
                        {block.reason && <p className="admin-sub">{block.reason}</p>}
                        <div className="filters-row">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setBlockActiveState(block.id, false, 'Дата разблокирована')}
                          >
                            Разблокировать
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              )
            })}
          </section>
        </section>
      )}
    </>
  )

  return (
    <AdminShell
      title="Управление днями"
      subtitle="Режим управления днями, диапазонами, экскурсиями и заявками."
      activeRoute="day-management"
      actions={
        <>
          <button type="button" className="btn" onClick={refreshCalendarRange}>Обновить</button>
          <button type="button" className="btn" onClick={logout}>Выход</button>
        </>
      }
    >
      <section className="admin-workspace">
        <KpiCards items={kpiItems} loading={loading} />
        <InlineAlert type="success" message={operationResult} onClose={() => setOperationResult('')} autoHideMs={4000} />
        <InlineAlert type="error" message={error} onClose={() => setError('')} autoHideMs={5000} />
        {loading && <p>Загрузка...</p>}
        <section className="day-layout-top">
          <CardSection
            title={isMobileLayout ? 'Шаг 1. Выбрать режим' : 'Шаг 1. Выбрать период'}
            subtitle={isMobileLayout
              ? 'На телефоне здесь выбирается только режим работы: один день или диапазон.'
              : 'Календарь задает рабочий режим. Можно переключиться вручную, если нужен один день или диапазон.'}
            className="day-calendar-card"
            tourId="day-calendar"
          >
            {renderPeriodSelectionContent()}
          </CardSection>

          <CardSection
            title={selectionMode === 'single' ? 'Шаг 2. Действия для дня' : 'Шаг 2. Действия для диапазона'}
            subtitle={selectedSummary}
            helper={selectionMode === 'single'
              ? 'Сначала выберите дату, затем используйте одну из операций: создать экскурсию или удалить день.'
              : 'Сначала выберите диапазон, затем выполните массовое создание или удаление периода.'}
            className={`day-actions-card ${shouldDisableRangeActions ? 'is-disabled' : ''}`}
            tourId="day-actions"
          >
            {selectionMode === 'range' && shouldDisableRangeActions && (
              <div className="disabled-note">
                Сначала выберите диапазон полностью: первая дата задает начало, вторая дата задает конец.
              </div>
            )}
            {selectionMode === 'single' && (
              <>
                {renderSingleCreateAction()}
                {renderSingleDeleteAction()}
              </>
            )}

            {selectionMode === 'range' && (
              <fieldset className="disabled-fieldset" disabled={shouldDisableRangeActions}>
                {renderRangeCreateAction()}
                {renderRangeDeleteAction()}
              </fieldset>
            )}
          </CardSection>
        </section>

        <CardSection
          title={selectionMode === 'single' ? 'Шаг 3. Проверить расписание выбранного дня' : 'Шаг 3. Проверить расписание выбранного диапазона'}
          subtitle={selectionMode === 'single'
            ? selectedSummary
            : selectedDates.length
              ? `Выбрано дней: ${selectedDates.length}`
              : (isMobileLayout ? 'Выберите диапазон в шаге 2' : 'Выберите диапазон в календаре')}
          helper={selectionMode === 'single'
            ? `Экскурсий: ${resultSummary.slotCount}.`
            : `Всего экскурсий в диапазоне: ${resultSummary.slotCount}.`}
          className="day-layout-bottom"
          tourId="day-results"
        >
          {renderResultsContent()}
        </CardSection>
      </section>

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

      {selectedSlotInfo && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={closeSlotBookings}>
          <section className="modal-card modal-card-lg modal-card-mobile-full" onClick={(e) => e.stopPropagation()}>
            <div className="card-section-header">
              <div>
                <h3>Заявки на экскурсию</h3>
                <p className="admin-sub">
                  {new Date(selectedSlotInfo.date).toLocaleDateString('ru-RU')} · {selectedSlotInfo.startTime} · {selectedSlotInfo.tourType.name}
                </p>
              </div>
              <button className="btn" type="button" onClick={closeSlotBookings}>Закрыть</button>
            </div>

            {loadingSlotBookings && <p className="admin-sub">Загрузка заявок...</p>}
            {!loadingSlotBookings && !slotBookings.length && <p className="admin-sub">На эту экскурсию пока никто не записался.</p>}

            {!loadingSlotBookings && slotBookings.length > 0 && (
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
                    {slotBookings.map((booking) => (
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
    </AdminShell>
  )
}
