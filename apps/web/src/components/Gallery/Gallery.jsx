import { galleryImages } from '../../utils/siteImages'
import Container from '../shared/Container'
import GalleryItem from './GalleryItem'
import './Gallery.css'

const Gallery = () => {
  const handleGalleryClick = (image) => {
    alert(`Открыть ${image.title}: ${image.description}`)
  }

  return (
    <section id="gallery" className="gallery">
      <Container>
        <h2 className="section-title">Галерея</h2>
        <div className="gallery-grid">
          {galleryImages.map((image, i) => (
            <GalleryItem
              key={image.id}
              image={image}
              index={i}
              onClick={handleGalleryClick}
            />
          ))}
        </div>
      </Container>
    </section>
  )
}

export default Gallery
