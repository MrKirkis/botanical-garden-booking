import SocialLinks from './SocialLinks'
import './ContactInfo.css'

const ContactInfo = () => {
  return (
    <div className="contacts-info">
      <div className="contact-item">
        <h3>Время работы</h3>
        <p>пн-пт с 8:30 до 17:30</p>
        <p>обед с 12:00 до 13:00</p>
      </div>
      
      <div className="contact-item">
        <h3>Адрес</h3>
        <p>улица Генкеля, Пермь</p>
      </div>
      
      <div className="contact-item">
        <h3>E-mail</h3>
        <a href="mailto:botgard@psu.ru">botgard@psu.ru</a>
      </div>
      
      <div className="contact-item">
        <h3>Телефоны</h3>
        <p>+7 (342) 239-61-20</p>
        <p>+7 (342) 239-61-21</p>
        <p>+7 (342) 239-61-22</p>
        <p>+7 (342) 239-61-23</p>
      </div>
      
      <SocialLinks />
    </div>
  )
}

export default ContactInfo
