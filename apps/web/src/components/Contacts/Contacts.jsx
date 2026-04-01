import { useEffect, useRef } from 'react'
import Container from '../shared/Container'
import SocialLinks from './SocialLinks'
import ContactInfo from './ContactInfo'
import './Contacts.css'

const YANDEX_MAP_LINK = 'https://yandex.ru/maps/?um=constructor%3A0fd0d57fbfd1a9aa08117a82f77abc37c95f96a9f02e7cee3d19d26cd05324a0&source=constructorLink'
const YANDEX_MAP_SCRIPT_SRC = 'https://api-maps.yandex.ru/services/constructor/1.0/js/?um=constructor%3A0fd0d57fbfd1a9aa08117a82f77abc37c95f96a9f02e7cee3d19d26cd05324a0&width=100%25&height=100%25&lang=ru_RU&scroll=true'

const Contacts = () => {
  const mapRef = useRef(null)

  useEffect(() => {
    const host = mapRef.current
    if (!host) return undefined

    host.innerHTML = ''

    const script = document.createElement('script')
    script.type = 'text/javascript'
    script.charset = 'utf-8'
    script.async = true
    script.src = YANDEX_MAP_SCRIPT_SRC
    host.appendChild(script)

    return () => {
      host.innerHTML = ''
    }
  }, [])

  return (
    <section id="contacts" className="contacts">
      <Container>
        <h2 className="section-title section-title--light">Контакты</h2>
        <div className="contacts-content">
          <ContactInfo />
          <div className="contacts-map">
            <div
              ref={mapRef}
              className="contacts-map-frame"
              aria-label="Яндекс Карта ботанического сада"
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
