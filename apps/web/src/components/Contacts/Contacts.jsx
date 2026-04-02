import Container from '../shared/Container'
import SocialLinks from './SocialLinks'
import ContactInfo from './ContactInfo'
import './Contacts.css'

const YANDEX_MAP_LINK = 'https://yandex.ru/maps/?um=constructor%3A0fd0d57fbfd1a9aa08117a82f77abc37c95f96a9f02e7cee3d19d26cd05324a0&source=constructorLink'
const YANDEX_MAP_EMBED_SRC = 'https://yandex.ru/map-widget/v1/?um=constructor%3A0fd0d57fbfd1a9aa08117a82f77abc37c95f96a9f02e7cee3d19d26cd05324a0&source=constructorLink'

const Contacts = () => {
  return (
    <section id="contacts" className="contacts">
      <Container>
        <h2 className="section-title section-title--light">Контакты</h2>
        <div className="contacts-content">
          <ContactInfo />
          <div className="contacts-map">
            <iframe
              src={YANDEX_MAP_EMBED_SRC}
              className="contacts-map-frame"
              title="Яндекс Карта ботанического сада"
              loading="lazy"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>

        <div className="copyright">
          <p>© 2025</p>
        </div>

        <div className="study-notice">
          <p>Учебный проект студентов ПГНИУ • Демонстрационный сайт</p>
        </div>
      </Container>
    </section>
  )
}

export default Contacts
