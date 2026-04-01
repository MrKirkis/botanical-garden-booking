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
              Ботанический сад Пермского государственного университета был создан в 1922 г.
              по инициативе и под руководством проф. А.Г. Генкеля. Здесь работали известные
              ученые – ботаники Д.А. Сабинин, В.И. Баранов, Е.А. Павский, внесшие своими
              исследованиями большой вклад в развитие биологических наук на Урале.
            </p>
            <p>
              В настоящее время Ботанический сад имени профессора А.Г.
              Генкеля входит в состав регионального Совета ботанических садов
              Урала и Поволжья, имеет статус научного учреждения и особо охраняемой природной территории.
              Основными научными направлениями работы являются: интродукция и акклиматизация растений,
              выведение и отбор новых форм и сортов, наиболее стойких и продуктивных в местных условиях.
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
