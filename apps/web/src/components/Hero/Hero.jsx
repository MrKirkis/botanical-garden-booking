import { useEffect, useState } from 'react'
import { heroImages } from '../../utils/siteImages'
import { useNavigation } from '../../hooks/useNavigation'
import Button from '../shared/Button'
import './Hero.css'

const Hero = () => {
  const { handleNavClick } = useNavigation()
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (heroImages.length <= 1) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setActiveIndex((currentIndex) => (currentIndex + 1) % heroImages.length)
    }, 5000)

    return () => window.clearInterval(intervalId)
  }, [])

  return (
    <section id="home" className="hero">
      <div className="hero-background">
        {heroImages.map((image, index) => (
          <div
            key={image.id}
            className={`hero-slide ${index === activeIndex ? 'is-active' : ''}`}
            style={{ backgroundImage: `url(${image.src})` }}
            aria-hidden="true"
          />
        ))}
        <div className="hero-overlay"></div>
      </div>
      <div className="hero-content">
        <h1 className="hero-title">Ботанический сад имени А.Г. Генкеля, Пермский университет</h1>
        <Button
          variant="cta"
          size="large"
          onClick={() => handleNavClick('booking')}
        >
          Записаться!
        </Button>
      </div>
    </section>
  )
}

export default Hero
