import SocialLinks from './SocialLinks'
import './ContactInfo.css'

const ContactInfo = () => {
  return (
    <div className="contacts-info">
      <div className="contact-item">
        <h3>Время работы</h3>
        <p>пн-пт с 10:00 до 16:00</p>
      </div>
      
      <div className="contact-item">
        <h3>Адрес</h3>
        <p>ул. Букирева 15, г. Пермь</p>
      </div>
      
      <div className="contact-item">
        <h3>E-mail</h3>
        <a href="mailto:botgard@psu.ru">botgard@psu.ru</a>
      </div>
      
      <div className="contact-item">
        <h3>Телефоны</h3>
        <p>+7 (342) 239-65-71</p>
        <p>+7 (342) 239-61-59</p>
        <p>+7 (342) 239-63-46</p>
        <p>+7 (342) 239-65-71</p>
      </div>
      
      <SocialLinks />
    </div>
  )
}

export default ContactInfo
