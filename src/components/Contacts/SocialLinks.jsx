import './SocialLinks.css'

const SocialLinks = () => {
  const handleSocialClick = (platform) => {
    const urls = {
      'mail': 'mailto:botgard@psu.ru',
      'vk': 'https://vk.com/botgard_psu',
      'telegram': 'https://t.me/botgard_psu'
    }
    if (urls[platform]) {
      window.open(urls[platform], '_blank')
    }
  }

  return (
  <div className="social-links">
    <button 
      className="social-link" 
      aria-label="Mail.ru"
      onClick={() => handleSocialClick('mail')}
    >
      <img src='src/assets/gmailLogo.png' alt="Mail.ru" />
    </button>
    
    <button 
      className="social-link" 
      aria-label="ВКонтакте"
      onClick={() => handleSocialClick('vk')}
    >
      <img src='src/assets/vkLogo.png' alt="ВКонтакте" />
    </button>
    
    <button 
      className="social-link" 
      aria-label="Telegram"
      onClick={() => handleSocialClick('telegram')}
    >
      <img src='src/assets/tgLogo.png' alt="Telegram" />
    </button>
  </div>
 )
}

export default SocialLinks
