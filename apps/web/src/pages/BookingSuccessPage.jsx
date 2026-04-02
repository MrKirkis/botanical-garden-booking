import Container from '../components/shared/Container'
import Card from '../components/shared/Card'

function formatDate(value) {
  if (!value) return 'уточненная дата'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('ru-RU')
}

export default function BookingSuccessPage({ booking, onReset, canceling = false, cancelError = '' }) {
  if (!booking) return null

  const tourDate = formatDate(booking.date)
  const tourTime = booking.time || 'уточненное время'

  return (
    <section id="booking" className="booking">
      <Container>
        <Card className="booking-card booking-success-card">
          <h2 className="section-title">Вы успешно записаны</h2>

          <p className="booking-success-text">
            Успешно записаны, вашу запись рассмотрят работники ботсада.
          </p>

          <div className="booking-success-visit">
            <span className="booking-success-visit-label">Дата посещения</span>
            <strong className="booking-success-visit-date">{tourDate}</strong>
            <span className="booking-success-visit-time">Время: {tourTime}</span>
            <span className="booking-success-visit-address">Ул. Генкеля, 7б</span>
          </div>

          <p className="booking-success-text">
            Приходите за 5 минут до начала экскурсии.
          </p>

          <p className="booking-success-text">
            Оплатить экскурсию до установки специального программного обеспечения на кассовый аппарат возможно перед началом экскурсии <span className="booking-success-accent">исключительно</span> безналичным способом через мобильное приложение «Сбера» в вкладке «Услуги Ботанического сада». Реквизиты для оплаты экскурсионных услуг размещены на сайте ПГНИУ в разделе «Реквизиты».
          </p>

          {cancelError && <p className="booking-error">{cancelError}</p>}

          {onReset && (
            <button type="button" className="booking-success-reset" onClick={onReset} disabled={canceling}>
              {canceling ? 'Отмена...' : 'Отменить запись'}
            </button>
          )}
        </Card>
      </Container>
    </section>
  )
}
