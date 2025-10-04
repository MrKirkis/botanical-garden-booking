import { useScroll } from '../../hooks/useScroll'
import { useNavigation } from '../../hooks/useNavigation'
import './Header.css'

const Header = () => {
  const { isScrolled, activeSection } = useScroll()
  const { isMenuOpen, handleNavClick, toggleMenu } = useNavigation()

  const handleBooking = (tourType) => {
    alert(`Запись на ${tourType} экскурсию. В разработке...`)
  }

  return (
    <header className={`header ${isScrolled ? 'header--scrolled' : ''}`}>
      <div className="container">
        <div className="logo">
          <div className="logo-icon">
            <img className="logo-flower" src='src/assets/botSadLogo.png' />
          </div>
          <span className="logo-text">БОТАНИЧЕСКИЙ САД ПГНИУ</span>
        </div>
        
        <nav className={`nav ${isMenuOpen ? 'nav--open' : ''}`}>
          <button 
            className="nav-toggle"
            onClick={toggleMenu}
            aria-label="Открыть меню"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
          
          <ul className="nav-list">
            <li>
              <button 
                className={`nav-link ${activeSection === 'home' ? 'active' : ''}`}
                onClick={() => handleNavClick('home')}
              >
                Главная
              </button>
            </li>
            <li>
              <button 
                className={`nav-link ${activeSection === 'tours' ? 'active' : ''}`}
                onClick={() => handleNavClick('tours')}
              >
                Экскурсии
              </button>
            </li>
            <li>
              <button 
                className={`nav-link ${activeSection === 'about' ? 'active' : ''}`}
                onClick={() => handleNavClick('about')}
              >
                О нас
              </button>
            </li>
            <li>
              <button 
                className="nav-link nav-link--cta"
                onClick={() => handleBooking('любую')}
              >
                Запись
              </button>
            </li>
            <li>
              <button 
                className={`nav-link ${activeSection === 'gallery' ? 'active' : ''}`}
                onClick={() => handleNavClick('gallery')}
              >
                Галерея
              </button>
            </li>
            <li>
              <button 
                className={`nav-link ${activeSection === 'contacts' ? 'active' : ''}`}
                onClick={() => handleNavClick('contacts')}
              >
                Контакты
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}

export default Header
