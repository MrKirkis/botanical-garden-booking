import { aboutImage } from '../../utils/siteImages'
import Container from '../shared/Container'
import './About.css'

const About = () => {
  return (
    <section id="about" className="about">
      <Container>
        <h2 className="section-title">О нас</h2>
        <div className="about-content">
          <div className="about-text">
            <p>
              Ботанический сад Пермского государственного университета был создан в 1922 году по инициативе
              и под руководством профессора А. Г. Генкеля. Это одновременно историческое место, научная
              площадка и живая городская территория для прогулок, наблюдений и экскурсий.
            </p>
            <p>
              Сегодня сад объединяет коллекции растений, просветительские маршруты и сезонные экспозиции.
              Поэтому в клиентском интерфейсе важно показывать реальные фотографии пространства, чтобы у
              посетителя сразу возникало ощущение настоящего места, а не абстрактной заглушки.
            </p>
          </div>
          <div className="about-image">
            <img src={aboutImage.src} alt={aboutImage.alt} loading="lazy" />
          </div>
        </div>
      </Container>
    </section>
  )
}

export default About
