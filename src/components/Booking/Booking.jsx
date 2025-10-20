import { useState } from 'react'
import Container from '../shared/Container'
import Button from '../shared/Button'
import Card from '../shared/Card'
import './Booking.css'

const tourTypes = [
  { 
    id: 1, 
    label: 'Индивидуальная',
    icon: '👤',
    description: 'Персональная экскурсия с гидом',
    maxPeople: 5
  },
  { 
    id: 2, 
    label: 'Групповая',
    icon: '👥',
    description: 'Экскурсия для организованных групп',
    maxPeople: 15
  },
  { 
    id: 3, 
    label: 'Сборная группа',
    icon: '🌿',
    description: 'Присоединитесь к группе других посетителей',
    maxPeople: 10
  }
]

// Базовые слоты времени для каждого типа экскурсии
const baseTimeSlots = {
  1: { // Индивидуальные
    maxSpots: 1,
    times: ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']
  },
  2: { // Групповые
    maxSpots: 15,
    times: ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']
  },
  3: { // Сборные
    maxSpots: 10,
    times: ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']
  }
}

// Имитация базы данных с бронированиями
const bookings = {
  '2025-10-15': {
    1: { // Индивидуальные
      '8:00': 1, '10:00': 1, '14:00': 1
    },
    2: { // Групповые
      '9:00': 5, '11:00': 10, '13:00': 8
    },
    3: { // Сборные
      '8:00': 3, '10:00': 7, '15:00': 5
    }
  },
  '2025-10-16': {
    1: {
      '9:00': 1, '13:00': 1, '15:00': 1
    },
    2: {
      '8:00': 12, '12:00': 7, '14:00': 9
    },
    3: {
      '10:00': 4, '13:00': 6, '16:00': 8
    }
  }
}

// Функция для получения доступных слотов на конкретную дату
const getAvailableSlots = (date, tourType) => {
  const baseSlots = baseTimeSlots[tourType]
  const dayBookings = bookings[date]?.[tourType] || {}
  
  return baseSlots.times.map((time, index) => {
    const booked = dayBookings[time] || 0
    const available = baseSlots.maxSpots - booked
    
    return {
      id: index + 1,
      time,
      spots: available,
      maxSpots: baseSlots.maxSpots
    }
  })
}

const isWeekend = (date) => {
  const day = date.getDay()
  return day === 0 || day === 6 // 0 - воскресенье, 6 - суббота
}

const isAvailableDay = (date) => {
  return true
}

const getDaysInMonth = (date) => {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  
  const days = []
  
  // Добавляем пустые ячейки для дней до начала месяца
  let firstDayOfWeek = firstDay.getDay() || 7 // Преобразуем 0 (воскресенье) в 7
  for (let i = 1; i < firstDayOfWeek; i++) {
    days.push(null)
  }
  
  // Добавляем все дни месяца
  for (let i = 1; i <= lastDay.getDate(); i++) {
    days.push(new Date(year, month, i))
  }
  
  return days
}

const Booking = () => {
  const [selectedType, setSelectedType] = useState(1)
  const [selectedGroup, setSelectedGroup] = useState(null)
  const [date, setDate] = useState('')
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [agree, setAgree] = useState(false)
  const [activeStep, setActiveStep] = useState('type') // type, date, time, contact

  const handleSubmit = (e) => {
    e.preventDefault()
    alert('Бронирование отправлено!')
  }

  const selectedTourType = tourTypes.find(type => type.id === selectedType)
  const availableSlots = date ? getAvailableSlots(date, selectedType) : []

  const handleDateChange = (newDate) => {
    const formattedDate = newDate instanceof Date 
      ? newDate.toISOString().split('T')[0]
      : newDate
    setDate(formattedDate)
    setSelectedGroup(null)
    setActiveStep('time')
  }

  const handleTypeChange = (typeId) => {
    setSelectedType(typeId)
    setSelectedGroup(null)
    setActiveStep('date')
  }

  const handleTimeSelect = (slotId) => {
    setSelectedGroup(slotId)
    setActiveStep('contact')
  }

  const isMobile = () => window.innerWidth < 768

  return (
    <section id="booking" className="booking">
      <Container>
        <div className="booking-header">
          <h2 className="section-title">Запись на экскурсию</h2>
          <p className="booking-subtitle">Выберите удобное время для посещения ботанического сада</p>
        </div>

        {/* Mobile Stepper */}
        {isMobile() && (
          <div className="booking-stepper">
            <div className={`stepper-step ${activeStep === 'type' ? 'active' : ''}`}>
              <span className="stepper-number">1</span>
              <span className="stepper-label">Тип</span>
            </div>
            <div className={`stepper-step ${activeStep === 'date' ? 'active' : ''}`}>
              <span className="stepper-number">2</span>
              <span className="stepper-label">Дата</span>
            </div>
            <div className={`stepper-step ${activeStep === 'time' ? 'active' : ''}`}>
              <span className="stepper-number">3</span>
              <span className="stepper-label">Время</span>
            </div>
            <div className={`stepper-step ${activeStep === 'contact' ? 'active' : ''}`}>
              <span className="stepper-number">4</span>
              <span className="stepper-label">Данные</span>
            </div>
          </div>
        )}

        <Card className="booking-card">
          <form className="booking-form" onSubmit={handleSubmit}>
            <div className="booking-grid">
              
              {/* Left Column - Visible on desktop, conditional on mobile */}
              <div className={`booking-left ${isMobile() && activeStep !== 'type' && activeStep !== 'time' ? 'mobile-hidden' : ''}`}>
                
                {/* Types Section */}
                {(isMobile() && activeStep === 'type') || !isMobile() ? (
                  <div className="booking-types">
                    <div className="booking-section-header">
                      <h3 className="booking-section-title">Вид экскурсии</h3>
                      {isMobile() && (
                        <button 
                          type="button" 
                          className="mobile-next-btn"
                          onClick={() => setActiveStep('date')}
                        >
                          Далее
                        </button>
                      )}
                    </div>
                    <div className="booking-types-list">
                      {tourTypes.map(type => (
                        <button
                          type="button"
                          key={type.id}
                          className={`booking-type-btn${selectedType === type.id ? ' active' : ''}`}
                          onClick={() => handleTypeChange(type.id)}
                        >
                          <span className="booking-type-icon">{type.icon}</span>
                          <div className="booking-type-info">
                            <span className="booking-type-label">{type.label}</span>
                            <span className="booking-type-desc">{type.description}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Groups Section */}
                {(isMobile() && activeStep === 'time') || !isMobile() ? (
                  <div className="booking-groups">
                    <div className="booking-section-header">
                      <h3 className="booking-section-title">Доступное время</h3>
                      {isMobile() && (
                        <div className="mobile-nav-buttons">
                          <button 
                            type="button" 
                            className="mobile-back-btn"
                            onClick={() => setActiveStep('date')}
                          >
                            Назад
                          </button>
                          <button 
                            type="button" 
                            className="mobile-next-btn"
                            onClick={() => setActiveStep('contact')}
                            disabled={!selectedGroup}
                          >
                            Далее
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="booking-groups-list">
                      {availableSlots.map(slot => (
                        <button
                          type="button"
                          key={slot.id}
                          className={`booking-group-btn${selectedGroup === slot.id ? ' active' : ''} ${slot.spots === 0 ? 'disabled' : ''}`}
                          onClick={() => slot.spots > 0 && handleTimeSelect(slot.id)}
                          disabled={slot.spots === 0}
                        >
                          <div className="booking-group-info">
                            <span className="booking-group-time">{slot.time}</span>
                            <span className="booking-group-label">
                              {selectedTourType?.label} экскурсия
                            </span>
                          </div>
                          <span className="booking-group-spots">
                            {slot.spots === 0 ? 'Нет мест' : `${slot.spots}/${slot.maxSpots}`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Right Column - Visible on desktop, conditional on mobile */}
              <div className={`booking-right ${isMobile() && activeStep !== 'date' && activeStep !== 'contact' ? 'mobile-hidden' : ''}`}>
                
                {/* Date Section */}
                {(isMobile() && activeStep === 'date') || !isMobile() ? (
                  <div className="booking-date">
                    <div className="booking-section-header">
                      <h3 className="booking-section-title">Выберите дату</h3>
                      {isMobile() && (
                        <div className="mobile-nav-buttons">
                          <button 
                            type="button" 
                            className="mobile-back-btn"
                            onClick={() => setActiveStep('type')}
                          >
                            Назад
                          </button>
                          <button 
                            type="button" 
                            className="mobile-next-btn"
                            onClick={() => setActiveStep('time')}
                            disabled={!date}
                          >
                            Далее
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="calendar">
                      <div className="calendar-header">
                        <button 
                          type="button"
                          className="calendar-nav-btn"
                          onClick={() => {
                            const newDate = new Date(currentMonth)
                            newDate.setMonth(newDate.getMonth() - 1)
                            setCurrentMonth(newDate)
                          }}
                        >
                          ←
                        </button>
                        <span className="calendar-month">
                          {new Date(currentMonth).toLocaleString('ru', { month: 'long', year: 'numeric' })}
                        </span>
                        <button 
                          type="button"
                          className="calendar-nav-btn"
                          onClick={() => {
                            const newDate = new Date(currentMonth)
                            newDate.setMonth(newDate.getMonth() + 1)
                            setCurrentMonth(newDate)
                          }}
                        >
                          →
                        </button>
                      </div>
                      <div className="calendar-weekdays">
                        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(day => (
                          <div key={day} className="calendar-weekday">{day}</div>
                        ))}
                      </div>
                      <div className="calendar-days">
                        {getDaysInMonth(currentMonth).map((day, index) => {
                          const isSelected = day && date && day.toISOString().split('T')[0] === date
                          const isDisabled = day && (
                            day < new Date(new Date().setHours(0,0,0,0)) || 
                            isWeekend(day) || 
                            !isAvailableDay(day)
                          )
                          
                          return (
                            <button
                              key={day ? day.toISOString() : `empty-${index}`}
                              type="button"
                              className={`calendar-day ${
                                !day ? 'empty' : ''
                              } ${isSelected ? 'selected' : ''
                              } ${isDisabled ? 'disabled' : ''
                              }`}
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
                ) : null}

                {/* Contact Section */}
                {(isMobile() && activeStep === 'contact') || !isMobile() ? (
                  <div className="booking-contact">
                    <div className="booking-section-header">
                      <h3 className="booking-section-title">Контактные данные</h3>
                      {isMobile() && (
                        <button 
                          type="button" 
                          className="mobile-back-btn"
                          onClick={() => setActiveStep('time')}
                        >
                          Назад
                        </button>
                      )}
                    </div>
                    <div className="booking-contact-grid">
                      <div className="booking-input-group">
                        <label htmlFor="name">Ваше имя</label>
                        <input
                          id="name"
                          type="text"
                          placeholder="Иван Иванов"
                          value={name}
                          onChange={e => setName(e.target.value)}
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
                          onChange={e => setEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="booking-agree">
                      <input
                        type="checkbox"
                        id="agree"
                        checked={agree}
                        onChange={e => setAgree(e.target.checked)}
                        required
                      />
                      <label htmlFor="agree">
                        Согласен на обработку персональных данных
                      </label>
                    </div>

                    <Button 
                      type="submit" 
                      variant="primary" 
                      size="large" 
                      className="booking-submit-btn"
                    >
                      Записаться на экскурсию
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </form>
        </Card>
      </Container>
    </section>
  )
}

export default Booking