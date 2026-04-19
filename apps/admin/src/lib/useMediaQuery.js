import { useEffect, useState } from 'react'

function getInitialValue(query) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(query).matches
}

export default function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => getInitialValue(query))

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined
    }

    const mediaQueryList = window.matchMedia(query)
    const updateMatch = (event) => setMatches(event.matches)

    setMatches(mediaQueryList.matches)

    if (typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', updateMatch)
      return () => mediaQueryList.removeEventListener('change', updateMatch)
    }

    mediaQueryList.addListener(updateMatch)
    return () => mediaQueryList.removeListener(updateMatch)
  }, [query])

  return matches
}
