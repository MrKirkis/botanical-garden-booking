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
              Ботанический сад имени А.Г.Генкеля — это уникальная научная и образовательная площадка, 
              основанная в 1916 году. На протяжении более века сад служит центром изучения 
              флоры Урала и других регионов мира.
            </p>
            <p>
              В саду работали выдающиеся ученые-ботаники, внесшие значительный вклад в 
              развитие отечественной науки. Здесь проводятся фундаментальные исследования 
              в области систематики, экологии и охраны растений.
            </p>
            <p>
              Основные научные направления включают изучение редких и исчезающих видов, 
              интродукцию растений, создание коллекций живых растений и гербариев.
            </p>
          </div>
          <div className="about-image">
            <div className="about-image-placeholder">
              <span>🌿</span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default About
