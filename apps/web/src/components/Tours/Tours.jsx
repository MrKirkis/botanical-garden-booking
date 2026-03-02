import { useEffect, useState } from 'react'
import Container from '../shared/Container'
import TourCard from './TourCard'
import { api } from '../../utils/api'
import './Tours.css'

const TOUR_EMOJIS = ['🧑‍🏫', '👥', '🌿', '🪴', '🍃']

const Tours = () => {
  const [tours, setTours] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    api.getTours()
      .then((response) => {
        if (!active) return
        const items = (response.items || []).map((item, index) => ({
          ...item,
          emoji: TOUR_EMOJIS[index % TOUR_EMOJIS.length],
        }))
        setTours(items)
      })
      .catch(() => {
        if (!active) return
        setError('Не удалось загрузить экскурсии')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section id="tours" className="tours">
      <Container>
        <h2 className="section-title">Экскурсии</h2>
        {loading && <p>Загрузка...</p>}
        {error && <p style={{ color: '#C62828' }}>{error}</p>}
        <div className="tours-grid">
          {tours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      </Container>
    </section>
  )
}

export default Tours