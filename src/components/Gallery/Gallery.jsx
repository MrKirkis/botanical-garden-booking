import { useState, useEffect } from 'react'
import Container from '../shared/Container'
import GalleryItem from './GalleryItem'
import './Gallery.css'

const Gallery = () => {
  const [galleryImages, setGalleryImages] = useState([])

  useEffect(() => {
    const images = Array.from({ length: 9 }, (_, i) => ({
      id: i,
      emoji: '🌸',
      title: `Фото ${i + 1}`,
      description: 'Красивые растения ботанического сада'
    }))
    setGalleryImages(images)
  }, [])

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
