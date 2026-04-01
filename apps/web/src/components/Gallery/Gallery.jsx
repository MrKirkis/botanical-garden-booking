import { useEffect, useState } from 'react'
import { galleryImages } from '../../utils/siteImages'
import Container from '../shared/Container'
import GalleryItem from './GalleryItem'
import './Gallery.css'

const Gallery = () => {
  const [activeImage, setActiveImage] = useState(null)

  useEffect(() => {
    if (!activeImage) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveImage(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [activeImage])

  const handleGalleryClick = (image) => {
    setActiveImage(image)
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

        {activeImage && (
          <div
            className="gallery-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={activeImage.title}
            onClick={() => setActiveImage(null)}
          >
            <div className="gallery-lightbox-content" onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="gallery-lightbox-close"
                onClick={() => setActiveImage(null)}
                aria-label="Close gallery"
              >
                X
              </button>
              <img src={activeImage.src} alt={activeImage.alt} className="gallery-lightbox-image" />
              <div className="gallery-lightbox-caption">
                <strong>{activeImage.title}</strong>
                <p>{activeImage.description}</p>
              </div>
            </div>
          </div>
        )}
      </Container>
    </section>
  )
}

export default Gallery
