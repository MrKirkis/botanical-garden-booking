import './GalleryItem.css'

const GalleryItem = ({ image, index, onClick }) => {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick(image)
    }
  }

  return (
    <div
      className="gallery-item"
      style={{ transform: `rotate(${(index % 3) * 5 - 5}deg)` }}
      onClick={() => onClick(image)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Открыть ${image.title}`}
    >
      <div className="gallery-image">
        <img src={image.src} alt={image.alt} loading="lazy" />
        <div className="gallery-caption">
          <strong>{image.title}</strong>
          <span>{image.description}</span>
        </div>
      </div>
    </div>
  )
}

export default GalleryItem
