import { useCallback, useEffect, useMemo, useState } from 'react'
import Container from '../shared/Container'
import Button from '../shared/Button'
import Card from '../shared/Card'
import BookingSuccessPage from '../../pages/BookingSuccessPage'
import { api } from '../../utils/api'
import './Booking.css'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const BOOKING_COOKIE = 'desktopsad_booking'

const formatLocalDate = (value) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatMonth = (value) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

const getDaysInMonth = (date) => {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)

  const days = []
  const firstDayOfWeek = firstDay.getDay() || 7

  for (let i = 1; i < firstDayOfWeek; i += 1) days.push(null)
  for (let i = 1; i <= lastDay.getDate(); i += 1) days.push(new Date(year, month, i))

  return days
}

const FULL_NAME_PATTERN = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s'-]{0,118}[A-Za-zА-Яа-яЁё]$/
const PHONE_PATTERN = /^\+7\d{10}$/

const sanitizeName = (value) => value
  .replace(/[^A-Za-zА-Яа-яЁё\s'-]/g, ' ')
  .replace(/\s+/g, ' ')
  .trimStart()

const extractRussianPhoneDigits = (value) => {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''

  if (digits[0] === '7' || digits[0] === '8') return digits.slice(1, 11)

  return digits.slice(0, 10)
}

const normalizePhone = (value) => {
  const digits = extractRussianPhoneDigits(value)
  if (!digits) return ''
  return `+7${digits}`
}

const formatPhoneInput = (value) => {
  const digits = extractRussianPhoneDigits(value)

  if (!digits) return '+7'
  if (digits.length <= 3) return `+7 (${digits}`
  if (digits.length <= 6) return `+7 (${digits.slice(0, 3)}) ${digits.slice(3)}`
  if (digits.length <= 8) return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`
}

const parseEventDateTime = (dateValue, timeValue) => {
  let year
  let month
  let day

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue || '')) {
    [year, month, day] = dateValue.split('-').map(Number)
  } else {
    const parsedDate = new Date(dateValue || '')
    if (Number.isNaN(parsedDate.getTime())) return null
    year = parsedDate.getFullYear()
    month = parsedDate.getMonth() + 1
    day = parsedDate.getDate()
  }

  const [hoursRaw, minutesRaw] = String(timeValue || '00:00').split(':')
  const hours = Number(hoursRaw)
  const minutes = Number(minutesRaw)

  const eventDate = new Date(year, month - 1, day, Number.isFinite(hours) ? hours : 0, Number.isFinite(minutes) ? minutes : 0, 0, 0)
  if (Number.isNaN(eventDate.getTime())) return null

  return eventDate
}

const clearBookingCookie = () => {
  document.cookie = `${BOOKING_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`
}

const setBookingCookie = (booking) => {
  if (!booking?.expiresAt) return
  const expiresAt = new Date(booking.expiresAt)
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) return

  const encoded = encodeURIComponent(JSON.stringify(booking))
  document.cookie = `${BOOKING_COOKIE}=${encoded}; expires=${expiresAt.toUTCString()}; path=/; SameSite=Lax`
}

const getBookingFromCookie = () => {
  const chunk = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${BOOKING_COOKIE}=`))

  if (!chunk) return null

  try {
    const parsed = JSON.parse(decodeURIComponent(chunk.slice(BOOKING_COOKIE.length + 1)))
    const expiresAtMs = new Date(parsed?.expiresAt || '').getTime()
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
      clearBookingCookie()
      return null
    }
    return parsed
  } catch {
    clearBookingCookie()
    return null
  }
}

const Booking = () => {
  const [tourTypes, setTourTypes] = useState([])
  const [selectedType, setSelectedType] = useState(null)
  const [selectedSlotId, setSelectedSlotId] = useState(null)
  const [date, setDate] = useState('')
  const [currentMonth, setCurrentMonth] = useState(new Date())

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)

  const [slots, setSlots] = useState([])
  const [availableDates, setAvailableDates] = useState([])
  const [loadingTours, setLoadingTours] = useState(false)
  const [loadingDates, setLoadingDates] = useState(false)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successBooking, setSuccessBooking] = useState(null)

  useEffect(() => {
    const storedBooking = getBookingFromCookie()
    if (storedBooking) setSuccessBooking(storedBooking)
  }, [])

  useEffect(() => {
    if (!successBooking?.expiresAt) return undefined

    const expiresMs = new Date(successBooking.expiresAt).getTime()
    if (!Number.isFinite(expiresMs)) return undefined

    const timeoutMs = expiresMs - Date.now()
    if (timeoutMs <= 0) {
      setSuccessBooking(null)
      clearBookingCookie()
      return undefined
    }

    const timeoutId = setTimeout(() => {
      setSuccessBooking(null)
      clearBookingCookie()
    }, timeoutMs)

    return () => clearTimeout(timeoutId)
  }, [successBooking])

  useEffect(() => {
    if (successBooking) return

    let active = true
    setLoadingTours(true)

    api.getTours()
      .then((response) => {
        if (!active) return

        const items = response.items || []

        setTourTypes(items)
        setSelectedType((current) => (current && items.some((tour) => tour.id === current) ? current : items[0]?.id ?? null))
      })
      .catch(() => {
        if (!active) return
        setError('Не удалось загрузить виды экскурсий')
      })
      .finally(() => {
        if (active) setLoadingTours(false)
      })

    return () => {
      active = false
    }
  }, [successBooking])

  const loadAvailableDates = useCallback(async () => {
    if (!selectedType || successBooking) {
      setAvailableDates([])
      return
    }

    setLoadingDates(true)

    try {
      const response = await api.getAvailableDates({
        tourTypeId: selectedType,
        month: formatMonth(currentMonth),
      })

      const items = response.items || []
      setAvailableDates(items)

      if (date && !items.includes(date)) {
        setDate('')
        setSelectedSlotId(null)
      }
    } catch {
      setError('Не удалось загрузить доступные даты')
    } finally {
      setLoadingDates(false)
    }
  }, [selectedType, currentMonth, date, successBooking])

  useEffect(() => {
    loadAvailableDates()
  }, [loadAvailableDates])

  const loadSlots = useCallback(async () => {
    if (!date || !selectedType || successBooking) {
      setSlots([])
      return
    }

    setLoadingSlots(true)

    try {
      const response = await api.getSlots({ date, tourTypeId: selectedType })
      setSlots(response.items || [])
    } catch {
      setError('Не удалось загрузить слоты')
    } finally {
      setLoadingSlots(false)
    }
  }, [date, selectedType, successBooking])

  useEffect(() => {
    loadSlots()
  }, [loadSlots])

  const selectedTourType = useMemo(
    () => tourTypes.find((tour) => tour.id === selectedType),
    [tourTypes, selectedType],
  )

  const availableDatesSet = useMemo(() => new Set(availableDates), [availableDates])

  const handleDateChange = (day) => {
    const formatted = formatLocalDate(day)
    setDate(formatted)
    setSelectedSlotId(null)
    setError('')
  }

  const resetBookingState = () => {
    setSuccessBooking(null)
    clearBookingCookie()
  }

  const handleNameChange = (event) => {
    setName(sanitizeName(event.target.value).slice(0, 120))
  }

  const handlePhoneChange = (event) => {
    setPhone(formatPhoneInput(event.target.value))
  }

  const handlePhoneFocus = () => {
    setPhone((current) => current || '+7')
  }

  const handlePhoneBlur = () => {
    if (!extractRussianPhoneDigits(phone)) setPhone('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const sanitizedName = sanitizeName(name).trim()
    const normalizedPhone = normalizePhone(phone)

    if (!selectedSlotId) {
      setError('Выберите доступное время')
      return
    }

    if (!FULL_NAME_PATTERN.test(sanitizedName)) {
      setError('Введите корректное имя')
      return
    }

    if (!PHONE_PATTERN.test(normalizedPhone)) {
      setError('Введите корректный телефон')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const response = await api.createBooking({
        scheduleId: String(selectedSlotId),
        fullName: sanitizedName,
        phone: normalizedPhone,
        participants: 1,
        concessionType: 'NONE',
        visitType: 'STANDARD',
      })

      const successDate = response?.schedule?.date || date
      const successTime = response?.schedule?.startTime || slots.find((slot) => slot.scheduleId === selectedSlotId)?.time || '00:00'
      const eventDate = parseEventDateTime(successDate, successTime)

      const nextSuccess = {
        bookingId: response?.bookingId || '',
        date: successDate,
        time: successTime,
        tourType: response?.tourType?.name || selectedTourType?.name || '',
        expiresAt: eventDate ? eventDate.toISOString() : null,
      }

      setSuccessBooking(nextSuccess)
      setBookingCookie(nextSuccess)
    } catch (submitError) {
      setError(submitError.message || 'Не удалось создать бронирование')
    } finally {
      setSubmitting(false)
    }
  }

  if (successBooking) {
    return <BookingSuccessPage booking={successBooking} onReset={resetBookingState} />
  }

  return (
    <section id="booking" className="booking">
      <Container>
        <div className="booking-header">
          <h2 className="section-title">Запись на экскурсию</h2>
          <p className="booking-subtitle">Выберите вид экскурсии, дату, время и оставьте контакты</p>
        </div>

        <Card className="booking-card">
          <form className="booking-form" onSubmit={handleSubmit}>
            <div className="booking-grid">
              <div className="booking-left">
                <div className="booking-types">
                  <h3 className="booking-section-title">Вид экскурсии</h3>
                  <div className="booking-types-list">
                    {loadingTours && <p>Загрузка видов экскурсий...</p>}
                    {!loadingTours && tourTypes.map((type) => (
                      <button
                        type="button"
                        key={type.id}
                        className={`booking-type-btn${selectedType === type.id ? ' active' : ''}`}
                        onClick={() => {
                          setSelectedType(type.id)
                          setSelectedSlotId(null)
                          setDate('')
                          setSlots([])
                          setError('')
                        }}
                      >
                        <span className="booking-type-icon">🌿</span>
                        <div className="booking-type-info">
                          <span className="booking-type-label">{type.name}</span>
                          <span className="booking-type-desc">{type.description}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="booking-groups">
                  <h3 className="booking-section-title">Доступное время</h3>
                  <div className="booking-groups-list">
                    {loadingSlots && <p>Загрузка слотов...</p>}
                    {!loadingSlots && slots.map((slot) => (
                      <button
                        type="button"
                        key={slot.scheduleId}
                        className={`booking-group-btn${selectedSlotId === slot.scheduleId ? ' active' : ''} ${slot.spots === 0 ? 'disabled' : ''}`}
                        onClick={() => slot.spots > 0 && setSelectedSlotId(slot.scheduleId)}
                        disabled={slot.spots === 0}
                      >
                        <div className="booking-group-info">
                          <span className="booking-group-time">{slot.time}</span>
                          <span className="booking-group-label">{selectedTourType?.name || 'Экскурсия'}</span>
                        </div>
                        <span className="booking-group-spots">
                          {slot.spots === 0 ? 'Нет мест' : `${slot.spots}/${slot.maxSpots}`}
                        </span>
                        <span className="booking-group-label">от {Number(slot.priceBase).toLocaleString('ru-RU')} ₽</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="booking-right">
                <div className="booking-date">
                  <h3 className="booking-section-title">Выберите дату</h3>
                  <div className="calendar">
                    <div className="calendar-header">
                      <button
                        type="button"
                        className="calendar-nav-btn"
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
                      >
                        {'<'}
                      </button>
                      <span className="calendar-month">
                        {currentMonth.toLocaleString('ru', { month: 'long', year: 'numeric' })}
                      </span>
                      <button
                        type="button"
                        className="calendar-nav-btn"
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
                      >
                        {'>'}
                      </button>
                    </div>

                    <div className="calendar-weekdays">
                      {WEEKDAYS.map((dayLabel) => (
                        <div key={dayLabel} className="calendar-weekday">{dayLabel}</div>
                      ))}
                    </div>

                    {loadingDates && <p style={{ margin: '0.75rem 0' }}>Обновляем доступные даты...</p>}

                    <div className="calendar-days">
                      {getDaysInMonth(currentMonth).map((day, index) => {
                        const dayValue = day ? formatLocalDate(day) : ''
                        const isSelected = day && date && dayValue === date
                        const isPast = day && day < new Date(new Date().setHours(0, 0, 0, 0))
                        const isAllowed = day && availableDatesSet.has(dayValue)
                        const isDisabled = day && (isPast || !isAllowed)

                        return (
                          <button
                            key={day ? day.getTime() : `empty-${index}`}
                            type="button"
                            className={`calendar-day ${!day ? 'empty' : ''} ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                            onClick={() => day && !isDisabled && handleDateChange(day)}
                            disabled={!day || isDisabled}
                          >
                            {day ? day.getDate() : ''}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="booking-contact">
                  <h3 className="booking-section-title">Контактные данные</h3>

                  <div className="booking-contact-grid">
                    <div className="booking-input-group">
                      <label htmlFor="name">Ваше имя</label>
                      <input
                        id="name"
                        type="text"
                        placeholder="Иван Иванов"
                        value={name}
                        onChange={handleNameChange}
                        maxLength={120}
                        autoComplete="name"
                        required
                      />
                    </div>

                    <div className="booking-input-group">
                      <label htmlFor="phone">Телефон</label>
                      <input
                        id="phone"
                        type="tel"
                        placeholder="+7 (900) 000-00-00"
                        value={phone}
                        onChange={handlePhoneChange}
                        onFocus={handlePhoneFocus}
                        onBlur={handlePhoneBlur}
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={18}
                        required
                      />
                    </div>
                  </div>

                  <div className="booking-agree">
                    <input
                      type="checkbox"
                      id="agree"
                      checked={agree}
                      onChange={(event) => setAgree(event.target.checked)}
                      required
                    />
                    <label htmlFor="agree">Согласен на обработку персональных данных</label>
                  </div>

                  {error && <p style={{ color: '#C62828', marginBottom: '1rem' }}>{error}</p>}

                  <Button
                    type="submit"
                    variant="primary"
                    size="large"
                    className="booking-submit-btn"
                    disabled={submitting || !selectedSlotId || !agree}
                  >
                    {submitting ? 'Отправка...' : 'Записаться на экскурсию'}
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </Card>
      </Container>
    </section>
  )
}

export default Booking
