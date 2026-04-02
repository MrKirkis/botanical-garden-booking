import { useCallback, useEffect, useMemo, useState } from 'react'
import Container from '../shared/Container'
import Button from '../shared/Button'
import Card from '../shared/Card'
import BookingSuccessPage from '../../pages/BookingSuccessPage'
import { api } from '../../utils/api'
import './Booking.css'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const BOOKING_COOKIE = 'desktopsad_booking'
const MOBILE_BREAKPOINT = '(max-width: 767px)'
const MOBILE_STEPS = ['tour', 'date', 'time', 'contact']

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

const formatReadableDate = (value) => {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' })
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
  const [mobileStep, setMobileStep] = useState('tour')
  const [isMobile, setIsMobile] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)

  const [slots, setSlots] = useState([])
  const [availableDates, setAvailableDates] = useState([])
  const [loadingTours, setLoadingTours] = useState(false)
  const [loadingDates, setLoadingDates] = useState(false)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [error, setError] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [successBooking, setSuccessBooking] = useState(null)

  useEffect(() => {
    const storedBooking = getBookingFromCookie()
    if (storedBooking) setSuccessBooking(storedBooking)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined

    const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT)
    const syncMobile = (event) => setIsMobile(event.matches)
    setIsMobile(mediaQuery.matches)

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncMobile)
      return () => mediaQuery.removeEventListener('change', syncMobile)
    }

    mediaQuery.addListener(syncMobile)
    return () => mediaQuery.removeListener(syncMobile)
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

  useEffect(() => {
    if (!isMobile) return
    if (!selectedType) {
      setMobileStep('tour')
      return
    }
    if (!date && ['time', 'contact'].includes(mobileStep)) {
      setMobileStep('date')
      return
    }
    if (!selectedSlotId && mobileStep === 'contact') {
      setMobileStep('time')
    }
  }, [isMobile, mobileStep, selectedType, date, selectedSlotId])

  const selectedTourType = useMemo(
    () => tourTypes.find((tour) => tour.id === selectedType),
    [tourTypes, selectedType],
  )

  const selectedSlot = useMemo(
    () => slots.find((slot) => slot.scheduleId === selectedSlotId) || null,
    [slots, selectedSlotId],
  )

  const availableDatesSet = useMemo(() => new Set(availableDates), [availableDates])
  const completedMobileSteps = {
    tour: Boolean(selectedType),
    date: Boolean(date),
    time: Boolean(selectedSlotId),
    contact: Boolean(
      FULL_NAME_PATTERN.test(sanitizeName(name).trim())
      && PHONE_PATTERN.test(normalizePhone(phone))
      && agree,
    ),
  }

  const handleTypeSelect = (typeId) => {
    setSelectedType(typeId)
    setSelectedSlotId(null)
    setDate('')
    setSlots([])
    setError('')
    if (isMobile) setMobileStep('date')
  }

  const handleDateChange = (day) => {
    const formatted = formatLocalDate(day)
    setDate(formatted)
    setSelectedSlotId(null)
    setError('')
    if (isMobile) setMobileStep('time')
  }

  const handleSlotSelect = (slotId) => {
    setSelectedSlotId(slotId)
    setError('')
    if (isMobile) setMobileStep('contact')
  }

  const resetBookingForm = () => {
    setSelectedType(null)
    setSelectedSlotId(null)
    setDate('')
    setCurrentMonth(new Date())
    setMobileStep('tour')
    setName('')
    setPhone('')
    setAgree(false)
    setSlots([])
    setAvailableDates([])
    setError('')
    setCancelError('')
  }

  const resetBookingState = () => {
    setSuccessBooking(null)
    setCanceling(false)
    setCancelError('')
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

  const handleCancelBooking = async () => {
    if (!successBooking?.bookingId) {
      resetBookingState()
      resetBookingForm()
      return
    }

    setCanceling(true)
    setCancelError('')

    try {
      await api.cancelBooking(successBooking.bookingId)
      resetBookingState()
      resetBookingForm()
    } catch (cancelSubmitError) {
      setCancelError(cancelSubmitError.message || 'Не удалось отменить запись')
    } finally {
      setCanceling(false)
    }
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

  const goToNextMobileStep = () => {
    if (mobileStep === 'tour' && selectedType) setMobileStep('date')
    if (mobileStep === 'date' && date) setMobileStep('time')
    if (mobileStep === 'time' && selectedSlotId) setMobileStep('contact')
  }

  const goToPreviousMobileStep = () => {
    if (mobileStep === 'date') setMobileStep('tour')
    if (mobileStep === 'time') setMobileStep('date')
    if (mobileStep === 'contact') setMobileStep('time')
  }

  const canOpenMobileStep = (step) => {
    if (step === 'tour') return true
    if (step === 'date') return Boolean(selectedType)
    if (step === 'time') return Boolean(selectedType && date)
    return Boolean(selectedType && date && selectedSlotId)
  }

  const getMobileStepLabel = (step) => {
    if (step === 'tour') return 'Экскурсия'
    if (step === 'date') return 'Дата'
    if (step === 'time') return 'Время'
    return 'Контакты'
  }

  const getMobileActionLabel = () => {
    if (mobileStep === 'tour') return 'К выбору даты'
    if (mobileStep === 'date') return 'К выбору времени'
    if (mobileStep === 'time') return 'К контактам'
    return submitting ? 'Отправка...' : 'Записаться на экскурсию'
  }

  const isMobileActionDisabled = () => {
    if (mobileStep === 'tour') return !selectedType || loadingTours
    if (mobileStep === 'date') return !date || loadingDates
    if (mobileStep === 'time') return !selectedSlotId || loadingSlots
    return submitting || !selectedSlotId || !agree
  }

  const renderTourList = () => (
    <div className="booking-types-list">
      {loadingTours && <p className="booking-inline-state">Загрузка видов экскурсий...</p>}
      {!loadingTours && tourTypes.map((type) => (
        <button
          type="button"
          key={type.id}
          className={`booking-type-btn${selectedType === type.id ? ' active' : ''}`}
          onClick={() => handleTypeSelect(type.id)}
        >
          <div className="booking-type-info">
            <span className="booking-type-label">{type.name}</span>
            <span className="booking-type-desc">{type.description}</span>
          </div>
        </button>
      ))}
    </div>
  )

  const renderCalendar = (compact = false) => (
    <div className={`calendar ${compact ? 'calendar--mobile' : ''}`}>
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

      {loadingDates && <p className="booking-inline-state">Обновляем доступные даты...</p>}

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
              className={`calendar-day ${!day ? 'empty' : ''} ${isAllowed && !isSelected && !isDisabled ? 'available' : ''} ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
              onClick={() => day && !isDisabled && handleDateChange(day)}
              disabled={!day || isDisabled}
            >
              {day ? day.getDate() : ''}
            </button>
          )
        })}
      </div>
    </div>
  )

  const renderSlots = () => (
    <div className="booking-groups-list">
      {loadingSlots && <p className="booking-inline-state">Загрузка слотов...</p>}
      {!loadingSlots && slots.map((slot) => (
        <button
          type="button"
          key={slot.scheduleId}
          className={`booking-group-btn${selectedSlotId === slot.scheduleId ? ' active' : ''} ${slot.spots === 0 ? 'disabled' : ''}`}
          onClick={() => slot.spots > 0 && handleSlotSelect(slot.scheduleId)}
          disabled={slot.spots === 0}
        >
          <div className="booking-group-info">
            <span className="booking-group-time">{slot.time}</span>
            <span className="booking-group-label">{selectedTourType?.name || 'Экскурсия'}</span>
          </div>
          <div className="booking-group-meta">
            <span className="booking-group-spots">
              {slot.spots === 0 ? 'Нет мест' : `Свободно мест: ${slot.spots}`}
            </span>
            <span className="booking-group-price">Цена: {Number(slot.priceBase).toLocaleString('ru-RU')} ₽</span>
          </div>
        </button>
      ))}
      {!loadingSlots && !slots.length && date && (
        <p className="booking-inline-state">На выбранную дату слоты пока недоступны.</p>
      )}
    </div>
  )

  const renderContactFields = (mobile = false) => (
    <>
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

      {!mobile && error && <p className="booking-error">{error}</p>}

      {!mobile && (
        <Button
          type="submit"
          variant="primary"
          size="large"
          className="booking-submit-btn"
          disabled={submitting || !selectedSlotId || !agree}
        >
          {submitting ? 'Отправка...' : 'Записаться на экскурсию'}
        </Button>
      )}
    </>
  )

  const renderMobileSummary = (label, value) => {
    if (!value) return null
    return (
      <div className="booking-mobile-summary" key={label}>
        <span className="booking-mobile-summary-label">{label}</span>
        <strong className="booking-mobile-summary-value">{value}</strong>
      </div>
    )
  }

  const renderMobileStepContent = () => {
    if (mobileStep === 'tour') {
      return <div className="booking-mobile-step-body booking-mobile-step-body--animated">{renderTourList()}</div>
    }

    if (mobileStep === 'date') {
      return (
        <div className="booking-mobile-step-body booking-mobile-step-body--animated">
          {renderCalendar(true)}
        </div>
      )
    }

    if (mobileStep === 'time') {
      return <div className="booking-mobile-step-body booking-mobile-step-body--animated">{renderSlots()}</div>
    }

    return (
      <div className="booking-mobile-step-body booking-mobile-step-body--contact booking-mobile-step-body--animated">
        {renderContactFields(true)}
      </div>
    )
  }

  const renderMobileLayout = () => (
    <Card className="booking-card booking-card--mobile">
      <form className="booking-form booking-form--mobile" onSubmit={handleSubmit}>
        <div className="booking-mobile-progress booking-mobile-progress--accordion">
          {MOBILE_STEPS.map((step, index) => {
            const isOpen = mobileStep === step
            const isClickable = canOpenMobileStep(step)
            const isCompleted = completedMobileSteps[step] && !isOpen

            return (
              <button
                type="button"
                key={step}
                className={`booking-mobile-progress-item booking-mobile-progress-trigger ${completedMobileSteps[step] || isOpen ? 'is-active' : ''} ${isCompleted ? 'is-complete' : ''} ${isOpen ? 'is-current' : ''} ${isClickable ? 'is-clickable' : 'is-locked'}`}
                onClick={() => isClickable && setMobileStep(step)}
                disabled={!isClickable}
              >
                <span>{index + 1}</span>
                <small>{getMobileStepLabel(step)}</small>
              </button>
            )
          })}
        </div>

        <div className="booking-mobile-shell booking-mobile-shell--accordion">
          <section key={mobileStep} className="booking-mobile-step-card booking-mobile-step-card--accordion is-open">
            <div className="booking-mobile-step-panel booking-mobile-step-panel--standalone">
              <div className="booking-mobile-step-head booking-mobile-step-head--accordion">
                {mobileStep !== 'tour' && (
                  <button
                    type="button"
                    className="booking-mobile-back"
                    onClick={goToPreviousMobileStep}
                  >
                    <span>←</span>
                    Назад
                  </button>
                )}
                <h3 className="booking-section-title booking-section-title--mobile">{getMobileStepLabel(mobileStep)}</h3>
              </div>

              {mobileStep !== 'tour' && (
                <div className="booking-mobile-summary-list">
                  {renderMobileSummary('Экскурсия', selectedTourType?.name)}
                  {['time', 'contact'].includes(mobileStep) && renderMobileSummary('Дата', formatReadableDate(date))}
                  {mobileStep === 'contact' && renderMobileSummary('Время', selectedSlot?.time)}
                </div>
              )}

              {renderMobileStepContent()}
            </div>
          </section>
        </div>

        <div className="booking-mobile-actions">
          {error && <p className="booking-error booking-error--mobile">{error}</p>}
          <Button
            type={mobileStep === 'contact' ? 'submit' : 'button'}
            variant={mobileStep === 'contact' ? 'primary' : 'secondary'}
            size="large"
            className="booking-submit-btn booking-submit-btn--mobile"
            disabled={isMobileActionDisabled()}
            onClick={mobileStep === 'contact' ? undefined : goToNextMobileStep}
          >
            {getMobileActionLabel()}
          </Button>
        </div>
      </form>
    </Card>
  )

  const renderDesktopLayout = () => (
    <Card className="booking-card">
      <form className="booking-form" onSubmit={handleSubmit}>
        <div className="booking-grid">
          <div className="booking-left">
            <div className="booking-types">
              <h3 className="booking-section-title">Вид экскурсии</h3>
              {renderTourList()}
            </div>

            <div className="booking-groups">
              <h3 className="booking-section-title">Доступное время</h3>
              {renderSlots()}
            </div>
          </div>

          <div className="booking-right">
            <div className="booking-date">
              <h3 className="booking-section-title">Выберите дату</h3>
              {renderCalendar(false)}
            </div>

            <div className="booking-contact">
              <h3 className="booking-section-title">Контактные данные</h3>
              {renderContactFields(false)}
            </div>
          </div>
        </div>
      </form>
    </Card>
  )

  if (successBooking) {
    return (
      <BookingSuccessPage
        booking={successBooking}
        onReset={handleCancelBooking}
        canceling={canceling}
        cancelError={cancelError}
      />
    )
  }

  return (
    <section id="booking" className="booking">
      <Container>
        <div className="booking-header">
          <h2 className="section-title">Запись на экскурсию</h2>
          <p className="booking-subtitle">Выберите вид экскурсии, дату, время и оставьте контакты</p>
        </div>

        {isMobile ? renderMobileLayout() : renderDesktopLayout()}
      </Container>
    </section>
  )
}

export default Booking
