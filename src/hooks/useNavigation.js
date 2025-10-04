import { useState } from 'react'

export const useNavigation = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const handleNavClick = (sectionId) => {
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' })
    }
    setIsMenuOpen(false)
  }

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen)
  }

  return {
    isMenuOpen,
    handleNavClick,
    toggleMenu
  }
}
