import { useNavigation } from '../../hooks/useNavigation'
import Button from '../shared/Button'
import './Hero.css'

const Hero = () => {
  const { handleNavClick } = useNavigation()

  return (
    <section id="home" className="hero">
      <div className="hero-background">
        <div className="hero-overlay"></div>
      </div>
      <div className="hero-content">
        <h1 className="hero-title">Ботанический сад имени А.Г.Генкеля, Пермский университет</h1>
        <Button 
          variant="cta"
          size="large"
          onClick={() => handleNavClick('tours')}
        >
          Поехали!
        </Button>
      </div>
    </section>
  )
}

export default Hero
