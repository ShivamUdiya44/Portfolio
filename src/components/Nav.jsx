import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { nav, person } from '../data/site.js'

const LINKS = nav

export default function Nav() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(null)
  const header = useRef(null)
  const toggle = useRef(null)
  const menu = useRef(null)
  const marker = useRef(null)

  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const room = document.documentElement.scrollHeight - innerHeight
      header.current.style.setProperty('--progress', room > 0 ? (scrollY / room).toFixed(4) : 0)
      if (pathname !== '/') return setActive(pathname.startsWith('/work') ? 'work' : null)
      let now = null
      for (const id of [...LINKS.map((l) => l[0]), 'contact']) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= innerHeight * 0.4) now = id
      }
      setActive(now)
    }
    const queue = () => { raf ||= requestAnimationFrame(read) }
    read()
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', queue); removeEventListener('resize', queue) }
  }, [pathname])

  // The marker slides to the active link.
  useLayoutEffect(() => {
    const place = () => {
      const link = menu.current.querySelector('.nav__list [aria-current]')
      const m = marker.current
      m.style.opacity = link ? 1 : 0
      if (link) m.style.transform = `translateX(${link.offsetLeft}px) scaleX(${link.offsetWidth / 100})`
    }
    place()
    document.fonts?.ready.then(place)
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [active])

  useEffect(() => {
    if (!open) return
    const others = [document.getElementById('main'), document.querySelector('.footer'), document.querySelector('.nav__name')].filter(Boolean)
    others.forEach((el) => { el.inert = true })
    document.documentElement.classList.add('menu-open')
    menu.current.querySelector('a').focus()
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current.focus() }
    }
    const wide = matchMedia('(min-width: 900px)')
    const onWide = () => setOpen(false)
    addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      others.forEach((el) => { el.inert = false })
      document.documentElement.classList.remove('menu-open')
      removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <header ref={header} className={`bar${open ? ' is-open' : ''}`}>
      <div className="bar__inner">
        <Link className="nav__name" to="/" onClick={() => window.scrollTo({ top: 0 })}>
          <svg className="bar__mark" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M4 29V11l6-6h12l6 6v18" />
            <path d="M11 29V15l3-3h4l3 3v14" />
          </svg>
          {person.name}
        </Link>
        <button ref={toggle} className="bar__toggle" type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
        <nav ref={menu} className="bar__menu" id="site-menu" aria-label="Main">
          <ul className="nav__list">
            {LINKS.map(([id, label], i) => (
              <li key={id} style={{ '--i': i }}>
                <Link className="bar__link" to={`/#${id}`} aria-current={active === id ? 'true' : undefined} onClick={close}>{label}</Link>
              </li>
            ))}
            <span ref={marker} className="bar__marker" aria-hidden="true" />
          </ul>
          <div className="bar__actions">
            <a className="bar__link" href={person.resume} download>Résumé</a>
            <Link className="btn btn--primary bar__cta" to="/#contact" onClick={close}>Contact</Link>
          </div>
        </nav>
      </div>
      <span className="bar__progress" aria-hidden="true" />
    </header>
  )
}
