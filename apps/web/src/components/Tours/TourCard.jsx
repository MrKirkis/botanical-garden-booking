import Card from '../shared/Card'
import Button from '../shared/Button'
import './TourCard.css'

const TourCard = ({ tour }) => {
  const handleBooking = () => {
    const target = document.getElementById('booking')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <Card className="tour-card">
      <div className="tour-image">
        <div className="tour-image-placeholder">
          <span>{tour.emoji || '🌿'}</span>
        </div>
      </div>
      <div className="tour-content">
        <h3 className="tour-title">{tour.name}</h3>
        <p className="tour-description">{tour.description}</p>
        <p className="tour-info">Максимум в группе: {tour.maxPeople}</p>
        <Button variant="ghost" onClick={handleBooking}>Записаться</Button>
      </div>
    </Card>
  )
}

export default TourCard