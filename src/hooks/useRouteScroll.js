import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Scrolls to the hash or the top after navigation; Back and Forward are left to the browser.
export default function useRouteScroll() {
  const { pathname, hash, key } = useLocation()
  const type = useNavigationType()
  const lastPath = useRef(pathname)

  useEffect(() => {
    const changedPage = lastPath.current !== pathname
    lastPath.current = pathname
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      el?.scrollIntoView({ behavior: changedPage || calm ? 'instant' : 'smooth' })
    } else if (changedPage && type !== 'POP') {
      window.scrollTo({ top: 0, behavior: 'instant' })
      document.getElementById('main')?.focus({ preventScroll: true })
    }
  }, [pathname, hash, key, type])
}
