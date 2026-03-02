import Container from '../shared/Container'
import SocialLinks from './SocialLinks'
import ContactInfo from './ContactInfo'
import './Contacts.css'

const Contacts = () => {
  return (
    <section id="contacts" className="contacts">
      <Container>
        <h2 className="section-title section-title--light">Контакты</h2>
        <div className="contacts-content">
          <ContactInfo />
          <div className="contacts-map">
            <div className="map-placeholder">
              <span>🗺️</span>
              <p>Интерактивная карта</p>
            </div>
          </div>
        </div>
        
        <div className="copyright">
          <p>© 2025</p>
        </div>
        
        {/* Добавляем пометку об учебном проекте */}
        <div className="study-notice">
          <p>Учебный проект студентов ПГНИУ • Демонстрационный сайт</p>
        </div>
      </Container>
    </section>
  )
}

export default Contacts