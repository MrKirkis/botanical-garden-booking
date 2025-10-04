import Container from '../shared/Container'
import TourCard from './TourCard'
import './Tours.css'

const Tours = () => {
  const tours = [
    {
      id: 1,
      title: 'Групповая',
      description: 'Сборные группы от 10 до 20 человек',
      info: '+подробная инфа',
      emoji: '🏛️',
      type: 'групповую'
    },
    {
      id: 2,
      title: 'Индивидуальная',
      description: 'Одиночная экскурсия с гидом',
      info: '+подробная инфа',
      emoji: '🏞️',
      type: 'индивидуальную'
    },
    {
      id: 3,
      title: 'Сборная',
      description: 'Одиночная экскурсия с гидом',
      info: '+подробная инфа',
      emoji: '🏞️',
      type: 'индивидуальную'
    }
  ]

  return (
    <section id="tours" className="tours">
      <Container>
        <h2 className="section-title">Экскурсии</h2>
        <div className="tours-grid">
          {tours.map(tour => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      </Container>
    </section>
  )
}

export default Tours
