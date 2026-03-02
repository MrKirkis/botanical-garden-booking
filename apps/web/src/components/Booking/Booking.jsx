import { useCallback, useEffect, useMemo, useState } from 'react'
import Container from '../shared/Container'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { api } from '../../utils/api'
import './Booking.css'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const formatLocalDate = (value) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const isWeekend = (date) => {
  const day = date.getDay()
  return day === 0 || day === 6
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

const Booking = () => {
  const [tourTypes, setTourTypes] = useState([])
  const [selectedType, setSelectedType] = useState(null)
  const [selectedSlotId, setSelectedSlotId] = useState(null)
  const [date, setDate] = useState('')
  const [currentMonth, setCurrentMonth] = useState(new Date())

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [agree, setAgree] = useState(false)

  const [slots, setSlots] = useState([])
  const [loadingTours, setLoadingTours] = useState(false)
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoadingTours(true)

    api.getTours()
      .then((response) => {
        if (!active) return
        const items = response.items || []
        setTourTypes(items)
        setSelectedType((current) => current ?? items[0]?.id ?? null)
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
  }, [])

  const loadSlots = useCallback(async () => {
    if (!date || !selectedType) {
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
  }, [date, selectedType])

  useEffect(() => {
    loadSlots()
  }, [loadSlots])

  useEffect(() => {
    if (!date || !selectedType) return undefined

    const timer = window.setInterval(() => {
      loadSlots()
    }, 15000)

    return () => window.clearInterval(timer)
  }, [date, selectedType, loadSlots])

  const selectedTourType = useMemo(
    () => tourTypes.find((tour) => tour.id === selectedType),
    [tourTypes, selectedType],
  )

  const handleDateChange = (day) => {
    setDate(formatLocalDate(day))
    setSelectedSlotId(null)
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!selectedSlotId) {
      setError('Выберите доступное время')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await api.createBooking({
        scheduleId: String(selectedSlotId),
        fullName: name.trim(),
        email: email.trim(),
        participants: 1,
        concessionType: 'NONE',
        visitType: 'STANDARD',
      })

      setName('')
      setEmail('')
      setAgree(false)
      setSelectedSlotId(null)
      await loadSlots()
      alert('Бронирование отправлено!')
    } catch (submitError) {
      setError(submitError.message || 'Не удалось создать бронирование')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section id="booking" className="booking">
      <Container>
        <div className="booking-header">
          <h2 className="section-title">Запись на экскурсию</h2>
          <p className="booking-subtitle">Выберите вид экскурсии, дату, слот и оставьте контакты</p>
        </div>

        <Card className="booking-card">
          <form className="booking-form" onSubmit={handleSubmit}>
            <div className="booking-grid">
              <div className="booking-left">
                <div className="booking-types">
                  <h3 className="booking-section-title">Вид экскурсии</h3>
                  <div className="booking-types-list">
                    {loadingTours && <p>Загрузка видов экскурсии...</p>}
                    {!loadingTours && tourTypes.map((type) => (
                      <button
                        type="button"
                        key={type.id}
                        className={`booking-type-btn${selectedType === type.id ? ' active' : ''}`}
                        onClick={() => {
                          setSelectedType(type.id)
                          setSelectedSlotId(null)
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

                    <div className="calendar-days">
                      {getDaysInMonth(currentMonth).map((day, index) => {
                        const isSelected = day && date && formatLocalDate(day) === date
                        const isDisabled = day && (
                          day < new Date(new Date().setHours(0, 0, 0, 0)) ||
                          isWeekend(day)
                        )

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
                        onChange={(event) => setName(event.target.value)}
                        required
                      />
                    </div>

                    <div className="booking-input-group">
                      <label htmlFor="email">Email</label>
                      <input
                        id="email"
                        type="email"
                        placeholder="example@mail.ru"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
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
                    disabled={submitting || !selectedSlotId}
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