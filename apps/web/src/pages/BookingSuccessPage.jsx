import Container from '../components/shared/Container'
import Card from '../components/shared/Card'

function formatDate(value) {
  if (!value) return 'уточненная дата'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('ru-RU')
}

export default function BookingSuccessPage({ booking, onReset }) {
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

          <p className="booking-success-text">
            Приходите к {tourTime} {tourDate} на Ул. Генкеля,7б. Запуск на экскурсию осуществляется за 5 минут до начала.
          </p>

          <p className="booking-success-text">
            Оплатить экскурсию до установки специального программного обеспечения на кассовый аппарат возможно перед началом экскурсии исключительно безналичным способом через мобильное приложение «Сбера» в вкладке «Услуги Ботанического сада». Реквизиты для оплаты экскурсионных услуг размещены на сайте ПГНИУ в разделе «Реквизиты».
          </p>

          {onReset && (
            <button type="button" className="booking-success-reset" onClick={onReset}>
              Оформить еще одну запись
            </button>
          )}
        </Card>
      </Container>
    </section>
  )
}
