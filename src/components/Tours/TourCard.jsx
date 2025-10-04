import Card from '../shared/Card'
import Button from '../shared/Button'
import './TourCard.css'

const TourCard = ({ tour }) => {
  const handleBooking = (tourType) => {
    alert(`Запись на ${tourType} экскурсию. В разработке...`)
  }

  return (
    <Card className="tour-card">
      <div className="tour-image">
        <div className="tour-image-placeholder">
          <span>{tour.emoji}</span>
        </div>
      </div>
      <div className="tour-content">
        <h3 className="tour-title">{tour.title}</h3>
        <p className="tour-description">{tour.description}</p>
        <p className="tour-info">{tour.info}</p>
        <Button 
          variant="ghost"
          onClick={() => handleBooking(tour.type)}
        >
          Записаться
        </Button>
      </div>
    </Card>
  )
}

export default TourCard
