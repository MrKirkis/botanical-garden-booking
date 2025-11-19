import './SocialLinks.css'

const SocialLinks = () => {
  const handleSocialClick = (platform) => {
    const urls = {
      'mail': 'mailto:botgard@psu.ru',
      'vk': 'https://vk.com/botsad_perm',
      'telegram': 'https://t.me/botgard_perm'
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
      <img src='/gmailLogo.png' alt="Mail.ru" />
    </button>
    
    <button 
      className="social-link" 
      aria-label="ВКонтакте"
      onClick={() => handleSocialClick('vk')}
    >
      <img src='/vkLogo.png' alt="ВКонтакте" />
    </button>
    
    <button 
      className="social-link" 
      aria-label="Telegram"
      onClick={() => handleSocialClick('telegram')}
    >
      <img src='/tgLogo.png' alt="Telegram" />
    </button>
  </div>
 )
}

export default SocialLinks
